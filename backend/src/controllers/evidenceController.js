import path from 'path';
import fs from 'fs';
import EvidenceFile from '../models/EvidenceFile.js';
import Incident from '../models/Incident.js';
import ChainOfCustodyLog from '../models/ChainOfCustodyLog.js';
import { computeFileHashes } from '../services/forensicService.js';
import { getUploadDir } from '../config/env.js';

const SAFE_MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pcap': 'application/octet-stream',
  '.eml': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/plain; charset=utf-8',
  '.log': 'text/plain; charset=utf-8',
  '.zip': 'application/zip',
};

const resolveStoredPath = (storedFilename) => {
  const uploadDir = getUploadDir();
  const safeName = path.basename(String(storedFilename || ''));
  const resolved = path.resolve(uploadDir, safeName);
  if (!safeName || !resolved.startsWith(`${uploadDir}${path.sep}`)) return null;
  return resolved;
};

const resolveSafeContentType = (storedFilename, originalFilename) => {
  const ext = path.extname(String(storedFilename || originalFilename || '')).toLowerCase();
  return SAFE_MIME_BY_EXT[ext] || 'application/octet-stream';
};

const canAccessEvidence = async (user, incidentId) => {
  if (!user || user.role === 'ADMIN') return true;
  const incident = await Incident.findById(incidentId).select('assignedTo').lean();
  return Boolean(incident?.assignedTo && String(incident.assignedTo) === String(user.id));
};

export const verifyEvidence = async (req, res) => {
  try {
    const evidence = await EvidenceFile.findById(req.params.id);
    if (!evidence) {
      return res.status(404).json({ success: false, message: 'Evidence file not found.' });
    }
    if (!(await canAccessEvidence(req.user, evidence.incidentId))) {
      return res.status(403).json({ success: false, message: 'You are not assigned to this case.' });
    }

    const filePath = resolveStoredPath(evidence.storedFilename);
    if (!filePath || !fs.existsSync(filePath)) {
      const details = `Integrity check failed: Stored file missing from disk (${evidence.storedFilename})`;
      evidence.verificationStatus = 'error';
      evidence.verificationDetails = details;
      evidence.verifiedAt = new Date();
      await evidence.save();

      await ChainOfCustodyLog.create({
        incidentId: evidence.incidentId,
        evidenceFileId: evidence._id,
        performedBy: req.user?.id || null,
        action: 'VERIFY_FAIL',
        details,
        calculatedHash: null,
        ipAddress: req.ip || '127.0.0.1',
      });
      return res.status(404).json({
        success: false,
        match: false,
        verificationStatus: evidence.verificationStatus,
        verifiedAt: evidence.verifiedAt,
        message: 'Evidence file missing from disk storage.',
      });
    }

    const currentHashes = await computeFileHashes(filePath);
    const isMatch = currentHashes.sha256.toLowerCase() === evidence.sha256Hash.toLowerCase();
    const verificationStatus = isMatch ? 'verified' : 'mismatch';
    const details = isMatch
      ? `Cryptographic integrity verified. SHA-256 matches baseline: ${currentHashes.sha256}`
      : `Cryptographic integrity FAILED. SHA-256 mismatch: ${currentHashes.sha256} vs baseline ${evidence.sha256Hash}`;

    evidence.verificationStatus = verificationStatus;
    evidence.verificationDetails = details;
    evidence.verifiedAt = new Date();
    await evidence.save();

    await ChainOfCustodyLog.create({
      incidentId: evidence.incidentId,
      evidenceFileId: evidence._id,
      performedBy: req.user?.id || null,
      action: isMatch ? 'VERIFY_PASS' : 'VERIFY_FAIL',
      details,
      calculatedHash: currentHashes.sha256,
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.status(200).json({
      success: true,
      match: isMatch,
      verificationStatus,
      verifiedAt: evidence.verifiedAt,
      currentHash: currentHashes.sha256,
      baselineHash: evidence.sha256Hash,
      md5: currentHashes.md5,
    });
  } catch (error) {
    const status = error.name === 'CastError' ? 400 : 500;
    return res.status(status).json({ success: false, message: status === 400 ? 'Invalid evidence ID.' : error.message });
  }
};

export const streamEvidence = async (req, res) => {
  try {
    const isPreview = req.query.disposition === 'inline';
    const evidence = await EvidenceFile.findById(req.params.id);
    if (!evidence) {
      return res.status(404).json({ success: false, message: 'Evidence file not found.' });
    }
    if (!(await canAccessEvidence(req.user, evidence.incidentId))) {
      return res.status(403).json({ success: false, message: 'You are not assigned to this case.' });
    }

    const filePath = resolveStoredPath(evidence.storedFilename);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'File not found on storage disk.' });
    }

    await ChainOfCustodyLog.create({
      incidentId: evidence.incidentId,
      evidenceFileId: evidence._id,
      performedBy: req.user?.id || null,
      action: isPreview ? 'VIEW' : 'DOWNLOAD',
      details: isPreview
        ? `Evidence file previewed: ${evidence.originalFilename}`
        : `Evidence file downloaded: ${evidence.originalFilename}`,
      calculatedHash: evidence.sha256Hash,
      ipAddress: req.ip || '127.0.0.1',
    });

    const stats = fs.statSync(filePath);
    const disposition = isPreview ? 'inline' : 'attachment';
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(evidence.originalFilename)}"`);
    res.setHeader('Content-Type', resolveSafeContentType(evidence.storedFilename, evidence.originalFilename));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Length', stats.size);

    const fileStream = fs.createReadStream(filePath);
    fileStream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: 'Failed to read evidence file.' });
      } else {
        res.destroy();
      }
    });
    fileStream.pipe(res);
  } catch (error) {
    if (res.headersSent) return res.end();
    const status = error.name === 'CastError' ? 400 : 500;
    return res.status(status).json({ success: false, message: status === 400 ? 'Invalid evidence ID.' : error.message });
  }
};

export default {
  verifyEvidence,
  streamEvidence,
};
