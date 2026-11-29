import StaffHeader from "./StaffHeader";

const NAVIGATION_ITEMS = [
  { label: "Cases", path: "/admin" },
  { label: "Case Details", path: "/admin/case-update" },
  { label: "Staff", path: "/admin/users" },
  { label: "Audit Log", path: "/admin/audit" },
];

export default function AdminHeader({ items = NAVIGATION_ITEMS }) {
  return (
    <StaffHeader
      items={items}
      homePath="/admin"
      homeLabel="NewGuard Admin Home"
      subtitle="Admin"
      roleLabel="Admin"
      navLabel="Administration navigation"
      mobileNavId="admin-mobile-nav"
      mobileNavLabel="Mobile administration navigation"
      initialsFallback="AD"
    />
  );
}
