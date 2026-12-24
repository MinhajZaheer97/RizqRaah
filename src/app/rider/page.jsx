import { RoleGuard } from "@/components/auth/RoleGuard";
import { RiderPortal } from "@/components/rider/RiderPortal";

export default function RiderPage() {
  return (
    <RoleGuard requiredRole="rider">
      <RiderPortal />
    </RoleGuard>
  );
}
