import { RoleGuard } from "@/components/auth/RoleGuard";
import { AdminPortal } from "@/components/admin/AdminPortal";

export default function AdminPage() {
  return (
    <RoleGuard requiredRole="admin">
      <AdminPortal />
    </RoleGuard>
  );
}
