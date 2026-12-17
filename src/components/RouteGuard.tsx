import { useEffect } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth, useCurrentUser, type AppRole } from "@/store/authStore";

interface RouteGuardProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[]; // if omitted, any logged-in user
}

export function RouteGuard({ children, allowedRoles }: RouteGuardProps) {
  const currentUserId = useAuth((s) => s.currentUserId);
  const user = useCurrentUser();
  const location = useLocation();

  if (!currentUserId || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  // ── OTA Viewer: ถูกจำกัดให้อยู่เฉพาะ /ota/* เท่านั้น ──────────────────────
  if (user.role === "OTA Viewer" && !location.pathname.startsWith("/ota")) {
    return <Navigate to="/ota/order-entry" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="p-8">
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 max-w-xl">
          <h2 className="font-bold text-destructive">ไม่มีสิทธิ์เข้าถึงหน้านี้</h2>
          <p className="text-sm text-muted-foreground mt-1">
            หน้านี้สำหรับ Role: {allowedRoles.join(", ")} เท่านั้น (Role ของคุณ: {user.role})
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

/**
 * MarketingOnlyGuard — /marketing/* เข้าได้เฉพาะทีม Marketing
 * (Marketing, Marketing Manager + Admin สำหรับดูแลระบบ/โหมด View As)
 * Role อื่นที่หลงเข้ามาหรือเปิดจากลิงก์ → แจ้งสิทธิ์ แล้วพากลับหน้า Home อัตโนมัติ
 */
const MARKETING_ROLES: AppRole[] = ["Marketing", "Marketing Manager", "Admin"];

export function MarketingOnlyGuard({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser();
  const navigate = useNavigate();
  const denied = !!user && !MARKETING_ROLES.includes(user.role);

  useEffect(() => {
    if (!denied) return;
    const t = setTimeout(() => navigate("/", { replace: true }), 4000);
    return () => clearTimeout(t);
  }, [denied, navigate]);

  if (!denied) return <>{children}</>;
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="max-w-md w-full rounded-2xl border bg-card shadow-lg p-8 text-center space-y-4">
        <div className="mx-auto w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center text-2xl">🔒</div>
        <h2 className="text-lg font-bold">สิทธิ์เฉพาะ Marketing เท่านั้น</h2>
        <p className="text-sm text-muted-foreground">
          หน้านี้สำหรับทีม Marketing เท่านั้น (Role ของคุณ: {user!.role})<br />
          ระบบจะพากลับหน้า Home ใน 4 วินาที
        </p>
        <button
          onClick={() => navigate("/", { replace: true })}
          className="inline-flex items-center justify-center px-5 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
        >
          กลับหน้า Home
        </button>
      </div>
    </div>
  );
}