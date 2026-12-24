import { RoleGuard } from "@/components/auth/RoleGuard";
import { DonorPortal } from "@/components/donor/DonorPortal";

export default function DonorPage() {
  return (
    <RoleGuard requiredRole="donor">
      <DonorPortal />
    </RoleGuard>
  );
}
