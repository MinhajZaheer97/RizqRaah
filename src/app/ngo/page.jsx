import { RoleGuard } from "@/components/auth/RoleGuard";
import { NgoPortal } from "@/components/ngo/NgoPortal";

export default function NgoPage() {
  return (
    <RoleGuard requiredRole="ngo">
      <NgoPortal />
    </RoleGuard>
  );
}
