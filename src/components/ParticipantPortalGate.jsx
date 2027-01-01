import { useAuth } from "@/lib/AuthContext";
import MyPortal from "@/pages/MyPortal";

export default function ParticipantPortalGate() {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (authError?.type === "user_not_registered") {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="max-w-sm space-y-2">
          <p className="font-black">This login is not registered for the portal</p>
          <p className="text-sm text-muted-foreground">Ask your provider to send you a login invite.</p>
        </div>
      </div>
    );
  }

  if (authError?.type === "auth_required" || authError?.type === "unknown") {
    navigateToLogin();
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  return <MyPortal />;
}