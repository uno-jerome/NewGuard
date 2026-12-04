import fs from 'fs';
import mongoose from 'mongoose';
import Incident from '../models/Incident.js';
import User from '../models/User.js';
import ChainOfCustodyLog from '../models/ChainOfCustodyLog.js';
import { registerPublicIncident } from '../services/incidentService.js';
import { ALLOWED_STATUSES, buildIncidentFilter } from '../utils/incidentHelpers.js';
import { generateDossierPDF } from '../utils/pdfGenerator.js';

const isClientError = (error) => error?.name === 'CastError' || error?.name === 'ValidationError';

const cleanupUploadedFiles = async (files) => {
  const list = Array.isArray(files) ? files : files ? [files] : [];
  await Promise.all(
    list.map((file) => (file?.path ? fs.promises.unlink(file.path).catch(() => {}) : Promise.resolve()))
  );
};

export const createPublicIncident = async (req, res) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const category = typeof req.body.category === 'string' ? req.body.category.trim() : '';
    const narrative = typeof req.body.narrative === 'string' ? req.body.narrative.trim() : '';
    if (!title || !category || !narrative) {
      await cleanupUploadedFiles(req.files);
      return res.status(400).json({ success: false, message: 'Title, category, and narrative are required.' });
    }
    const { trackingId } = await registerPublicIncident({ ...req.body, title, category, narrative }, req.files, req.ip, req.user);
    return res.status(201).json({ success: true, trackingId });
  } catch (error) {
    const status = isClientError(error) ? 400 : 500;
    return res.status(status).json({ success: false, message: `Failed to create incident: ${error.message}` });
  }
};

const canAccessIncident = (user, incident) => {
  if (!user || user.role === 'ADMIN') return true;
  const assignedId = incident.assignedTo?._id || incident.assignedTo;
  return Boolean(assignedId && String(assignedId) === String(user.id));
};

export const getIncidentByTrackingId = async (req, res) => {
  try {
    const rawId = String(req.params.trackingId).replace(/[^A-Z0-9-]/gi, '').toUpperCase();
    const incident = await Incident.findOne({ trackingId: rawId })
      .select('trackingId title category status priority incidentDate notes createdAt updatedAt');
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found with given tracking ID.' });
    return res.status(200).json({ success: true, incident });
  } catch (error) {
    const status = isClientError(error) ? 400 : 500;
    return res.status(status).json({ success: false, message: isClientError(error) ? 'Invalid case ID.' : error.message });
  }
};

export const getIncidents = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const filter = buildIncidentFilter(req.query);
    const scopeFilter = {};

    if (['INVESTIGATOR', 'ANALYST'].includes(req.user?.role)) {
      const assignedObjectId = mongoose.Types.ObjectId.isValid(req.user.id)
        ? new mongoose.Types.ObjectId(req.user.id)
        : req.user.id;
      filter.assignedTo = assignedObjectId;
      scopeFilter.assignedTo = assignedObjectId;
    }

    const skip = (page - 1) * limit;
    const [incidents, total, summaryAgg] = await Promise.all([
      Incident.find(filter)
        .populate({ path: 'assignedTo', match: { isActive: true }, select: 'name email role' })
        .populate('reportedBy', 'name email role')
        .populate('evidenceFiles', 'originalFilename fileSize mimeType sha256Hash md5Hash verificationStatus verifiedAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Incident.countDocuments(filter),
      Incident.aggregate([
        { $match: scopeFilter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            pendingReview: {
              $sum: { $cond: [{ $in: ['$status', ['Reported', 'Under Review']] }, 1, 0] },
            },
            highCritical: {
              $sum: { $cond: [{ $in: ['$priority', ['HIGH', 'CRITICAL']] }, 1, 0] },
            },
            investigating: {
              $sum: { $cond: [{ $eq: ['$status', 'Investigating'] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const summary = summaryAgg[0] || { total: 0, pendingReview: 0, highCritical: 0, investigating: 0 };

    return res.status(200).json({
      success: true,
      incidents,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      summary: {
        total: summary.total,
        pendingReview: summary.pendingReview,
        highCritical: summary.highCritical,
        investigating: summary.investigating,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const assignIncident = async (req, res) => {
  try {
    const { analystId } = req.body;
    const analyst = await User.findOne({ _id: analystId, role: { $in: ['INVESTIGATOR', 'ANALYST'] }, isActive: true });
    if (!analyst) return res.status(404).json({ success: false, message: 'Active analyst not found.' });

    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });

    const prevDoc = incident.assignedTo
      ? await User.findOne({ _id: incident.assignedTo, isActive: true }, 'name email').lean()
      : null;

    incident.assignedTo = analyst._id;
    const [logDetails, logAction] = prevDoc
      ? [
          `Custody transferred from ${prevDoc.name} (${prevDoc.email}) to ${analyst.name} (${analyst.email}) by Admin ${req.user.name || req.user.email}`,
          'CUSTODY_TRANSFER',
        ]
      : [
          `Case assigned to ${analyst.name} (${analyst.email}) by Admin ${req.user.name || req.user.email}`,
          'CASE_ASSIGNMENT',
        ];

    await Promise.all([
      incident.save(),
      ChainOfCustodyLog.create({
        incidentId: incident._id,
        evidenceFileId: null,
        performedBy: req.user.id,
        action: logAction,
        details: logDetails,
        ipAddress: req.ip || '127.0.0.1',
      }),
    ]);

    await incident.populate([
      { path: 'assignedTo', match: { isActive: true }, select: 'name email role' },
      { path: 'reportedBy', select: 'name email role' },
      { path: 'evidenceFiles' },
    ]);

    return res.status(200).json({ success: true, incident });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const getIncidentById = async (req, res) => {
  try {
    const incident = await Incident.findById(req.params.id)
      .populate({ path: 'assignedTo', match: { isActive: true }, select: 'name email role' })
      .populate('reportedBy', 'name email role')
      .populate('evidenceFiles');
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });
    if (!canAccessIncident(req.user, incident)) {
      return res.status(403).json({ success: false, message: 'You are not assigned to this case.' });
    }

    const custodyLogs = await ChainOfCustodyLog.find({ incidentId: incident._id })
      .populate('performedBy', 'name email role')
      .populate('evidenceFileId', 'originalFilename')
      .sort({ timestamp: 1 });
    return res.status(200).json({ success: true, incident, custodyLogs });
  } catch (error) {
    const status = isClientError(error) ? 400 : 500;
    return res.status(status).json({ success: false, message: isClientError(error) ? 'Invalid case ID.' : error.message });
  }
};

export const updateStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status. Must be one of: ${ALLOWED_STATUSES.join(', ')}` });
    }

    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });
    if (!canAccessIncident(req.user, incident)) {
      return res.status(403).json({ success: false, message: 'You are not assigned to this case.' });
    }

    const previousStatus = incident.status;
    incident.status = status;
    await incident.save();

    await ChainOfCustodyLog.create({
      incidentId: incident._id,
      evidenceFileId: null,
      performedBy: req.user.id,
      action: 'STATUS_CHANGE',
      details: `Status changed from "${previousStatus}" to "${status}" by ${req.user.name || req.user.email}`,
      ipAddress: req.ip || '127.0.0.1',
    });

    await incident.populate([
      { path: 'assignedTo', match: { isActive: true }, select: 'name email role' },
      { path: 'reportedBy', select: 'name email role' },
      { path: 'evidenceFiles' },
    ]);

    return res.status(200).json({ success: true, incident });
  } catch (error) {
    const status = isClientError(error) ? 400 : 500;
    return res.status(status).json({ success: false, message: isClientError(error) ? 'Invalid case ID.' : error.message });
  }
};

export const addNote = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ success: false, message: 'Note text cannot be empty.' });

    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });
    if (!canAccessIncident(req.user, incident)) {
      return res.status(403).json({ success: false, message: 'You are not assigned to this case.' });
    }

    const newNote = { author: req.user.name || req.user.email, text: text.trim(), date: new Date() };
    incident.notes.push(newNote);
    await incident.save();

    await ChainOfCustodyLog.create({
      incidentId: incident._id,
      evidenceFileId: null,
      performedBy: req.user.id,
      action: 'NOTE_ADDED',
      details: `Note added by ${req.user.name || req.user.email}`,
      ipAddress: req.ip || '127.0.0.1',
    });
    return res.status(200).json({ success: true, notes: incident.notes });
  } catch (error) {
    const status = isClientError(error) ? 400 : 500;
    return res.status(status).json({ success: false, message: isClientError(error) ? 'Invalid case ID.' : error.message });
  }
};

export const exportDossier = async (req, res) => {
  try {
    const incident = await Incident.findById(req.params.id)
      .populate({ path: 'assignedTo', match: { isActive: true }, select: 'name email role' })
      .populate('reportedBy', 'name email role')
      .populate('evidenceFiles');
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });
    if (!canAccessIncident(req.user, incident)) {
      return res.status(403).json({ success: false, message: 'You are not assigned to this case.' });
    }
    if (!['Resolved', 'Closed'].includes(incident.status)) {
      return res.status(409).json({ success: false, message: 'The case must be resolved or closed before its report can be exported.' });
    }

    const logs = await ChainOfCustodyLog.find({ incidentId: incident._id })
      .populate('performedBy', 'name email role')
      .populate('evidenceFileId', 'originalFilename')
      .sort({ timestamp: 1 });

    await ChainOfCustodyLog.create({
      incidentId: incident._id,
      evidenceFileId: null,
      performedBy: req.user.id,
      action: 'DOSSIER_EXPORT',
      details: 'Case report exported as PDF',
      ipAddress: req.ip || '127.0.0.1',
    });
    return generateDossierPDF(incident, logs, res, req.user);
  } catch (error) {
    if (res.headersSent) return res.end();
    const status = isClientError(error) ? 400 : 500;
    return res.status(status).json({ success: false, message: isClientError(error) ? 'Invalid case ID.' : error.message });
  }
};

export const getAuditLog = async (req, res) => {
  try {
    const limit = Math.min(2000, Math.max(1, parseInt(req.query.limit, 10) || 1000));
    const logs = await ChainOfCustodyLog.find()
      .populate('performedBy', 'name role')
      .populate('incidentId', 'trackingId title')
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    const entries = logs.map((log) => ({
      id: log._id,
      action: log.action,
      actor: log.performedBy?.name ?? 'Public (Anonymous)',
      role: log.performedBy?.role === 'ADMIN' ? 'Admin' : ['INVESTIGATOR', 'ANALYST'].includes(log.performedBy?.role) ? 'Investigator' : 'Client',
      ip: log.ipAddress || null,
      details: log.details,
      timestamp: log.timestamp,
      incidentId: log.incidentId?.trackingId ?? null,
      incidentTitle: log.incidentId?.title ?? null,
      calculatedHash: log.calculatedHash ?? null,
    }));

    const incidentOptions = [...new Map(
      logs
        .filter((l) => l.incidentId)
        .map((l) => [String(l.incidentId._id), { id: l.incidentId.trackingId, name: l.incidentId.trackingId }])
    ).values()];

    return res.status(200).json({ success: true, entries, incidentOptions });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export default { createPublicIncident, getIncidentByTrackingId, getIncidents, getIncidentById, assignIncident, updateStatus, addNote, exportDossier, getAuditLog };
