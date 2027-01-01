import { base44 } from "@/api/base44Client";

// Opens a privately stored file by creating a short-lived signed URL.
// The tab is opened before awaiting so pop-up blockers allow it.
export async function openPrivateFile(file_uri) {
  const win = window.open("", "_blank");
  try {
    const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri });
    if (win) win.location.href = signed_url;
    else window.location.href = signed_url;
  } catch (e) {
    if (win) win.close();
    throw e;
  }
}

// Signs a private file and returns its contents as text (used for in-app document viewing).
export async function fetchPrivateText(file_uri) {
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri });
  const res = await fetch(signed_url);
  return res.text();
}