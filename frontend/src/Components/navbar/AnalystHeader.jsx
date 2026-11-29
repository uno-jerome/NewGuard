import StaffHeader from "./StaffHeader";

const NAVIGATION_ITEMS = [
  { label: "My Cases", path: "/analyst" },
  { label: "Case Details", path: "/analyst/case-update" },
];

export default function AnalystHeader({ items = NAVIGATION_ITEMS }) {
  return (
    <StaffHeader
      items={items}
      homePath="/analyst"
      homeLabel="NewGuard Investigator Home"
      subtitle="Investigator"
      roleLabel="Investigator"
      navLabel="Investigator navigation"
      mobileNavId="analyst-mobile-nav"
      mobileNavLabel="Mobile investigator navigation"
      initialsFallback="NG"
    />
  );
}
