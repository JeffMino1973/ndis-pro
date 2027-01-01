// Every data collection in the app, grouped for the Data Backup & Export page.

export const BACKUP_COLLECTIONS = [
  { name: "Participant", label: "Participants", group: "People" },
  { name: "StaffMember", label: "Staff Members", group: "People" },
  { name: "User", label: "App Users", group: "People" },

  { name: "Shift", label: "Roster Shifts", group: "Rostering & Billing" },
  { name: "Invoice", label: "Invoices", group: "Rostering & Billing" },
  { name: "PayslipRecord", label: "Payslips", group: "Rostering & Billing" },
  { name: "Quote", label: "Quotes", group: "Rostering & Billing" },
  { name: "ServiceAgreement", label: "Service Agreements", group: "Rostering & Billing" },
  { name: "Timesheet", label: "Timesheets", group: "Rostering & Billing" },
  { name: "ShiftLog", label: "Shift Logs", group: "Rostering & Billing" },
  { name: "Receipt", label: "Receipts", group: "Rostering & Billing" },

  { name: "ShiftNote", label: "Shift Notes", group: "Shift Notes" },
  { name: "ShiftNoteRecord", label: "Shift Note Records", group: "Shift Notes" },

  { name: "RiskAssessment", label: "Risk Assessments", group: "Compliance & Plans" },
  { name: "Incident", label: "Incidents", group: "Compliance & Plans" },
  { name: "BehaviourIncident", label: "Behaviour Incidents", group: "Compliance & Plans" },
  { name: "Complaint", label: "Complaints", group: "Compliance & Plans" },
  { name: "RestrictivePractice", label: "Restrictive Practices", group: "Compliance & Plans" },
  { name: "SupportPlan", label: "Support Plans", group: "Compliance & Plans" },
  { name: "ImplementationProgram", label: "Implementation Programs", group: "Compliance & Plans" },
  { name: "EpilepsyPlan", label: "Epilepsy Plans", group: "Compliance & Plans" },
  { name: "PositiveBehaviourSupportPlan", label: "Positive Behaviour Support Plans", group: "Compliance & Plans" },
  { name: "HealthCarePlan", label: "Health Care Plans", group: "Compliance & Plans" },
  { name: "Medication", label: "Medications", group: "Compliance & Plans" },
  { name: "ProgressNote", label: "Progress Notes", group: "Compliance & Plans" },
  { name: "AuditChecklist", label: "Audit Checklists", group: "Compliance & Plans" },
  { name: "AuditLog", label: "Audit Log", group: "Compliance & Plans" },
  { name: "BusinessDocument", label: "Business Documents", group: "Compliance & Plans" },
  { name: "Document", label: "Documents", group: "Compliance & Plans" },
  { name: "StaffComplianceDoc", label: "Staff Compliance Docs", group: "Compliance & Plans" },

  { name: "LMSCourse", label: "LMS Courses", group: "Learning" },
  { name: "LMSEnrollment", label: "LMS Enrollments", group: "Learning" },

  { name: "LinkItem", label: "Useful Links", group: "Portal & Settings" },
  { name: "ShoppingItem", label: "Shopping Items", group: "Portal & Settings" },
  { name: "ShoppingList", label: "Shopping Lists", group: "Portal & Settings" },
  { name: "StationeryTemplate", label: "Stationery Templates", group: "Portal & Settings" },
  { name: "NavPermissions", label: "Menu Permissions", group: "Portal & Settings" },
  { name: "OnboardingRequest", label: "Onboarding Requests", group: "Portal & Settings" },

  { name: "PolicyRegister", label: "Policy Register", group: "Governance & Workforce" },
  { name: "PolicyAcknowledgement", label: "Policy Acknowledgements", group: "Governance & Workforce" },
  { name: "ProviderRegister", label: "Provider Register", group: "Governance & Workforce" },
  { name: "InsurancePolicy", label: "Insurance Policies", group: "Governance & Workforce" },
  { name: "PublicClaim", label: "Public Claims", group: "Governance & Workforce" },
  { name: "PrivacyBreach", label: "Privacy Breaches", group: "Governance & Workforce" },
  { name: "PrivacyRequest", label: "Privacy Requests", group: "Governance & Workforce" },
  { name: "ContinuousImprovement", label: "Continuous Improvement", group: "Governance & Workforce" },
  { name: "Feedback", label: "Feedback", group: "Governance & Workforce" },
  { name: "RestrictivePracticeAuthorisation", label: "Restrictive Practice Authorisations", group: "Governance & Workforce" },
  { name: "WorkerScreening", label: "Worker Screening", group: "Governance & Workforce" },
  { name: "WorkerEngagement", label: "Worker Engagements", group: "Governance & Workforce" },
  { name: "StaffCompetency", label: "Staff Competency", group: "Governance & Workforce" },
  { name: "ParticipantAccess", label: "Participant Portal Access", group: "Governance & Workforce" },
  { name: "ParticipantConsent", label: "Participant Consents", group: "Governance & Workforce" },
  { name: "MonthEndClose", label: "Month-End Closes", group: "Governance & Workforce" },
];

export const BACKUP_GROUPS = [
  "People",
  "Rostering & Billing",
  "Shift Notes",
  "Compliance & Plans",
  "Learning",
  "Portal & Settings",
  "Governance & Workforce",
];

export function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function downloadCSV(data, filename) {
  if (!data.length) return;
  const keys = Object.keys(data[0]);
  const csvRows = [
    keys.join(","),
    ...data.map((row) =>
      keys
        .map((k) => {
          const val = row[k];
          const str = val === null || val === undefined ? "" : typeof val === "object" ? JSON.stringify(val) : String(val);
          return `"${str.replace(/"/g, '""')}"`;
        })
        .join(",")
    ),
  ];
  const blob = new Blob(["\ufeff" + csvRows.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// Fetch every collection for a full backup. One failing table never stops the rest.
export async function fetchFullBackup(base44) {
  const results = await Promise.allSettled(
    BACKUP_COLLECTIONS.map(async (c) => {
      const records = await base44.entities[c.name].list("-created_date", 2000);
      return { name: c.name, records };
    })
  );

  const collections = {};
  const failed = [];
  results.forEach((r, i) => {
    const c = BACKUP_COLLECTIONS[i];
    if (r.status === "fulfilled") {
      collections[c.name] = { label: c.label, count: r.value.records.length, records: r.value.records };
    } else {
      failed.push(c.label);
      collections[c.name] = { label: c.label, count: 0, records: [], error: true };
    }
  });

  return {
    exported_at: new Date().toISOString(),
    app: "SZ-Jie Support Services",
    total_collections: BACKUP_COLLECTIONS.length,
    total_records: Object.values(collections).reduce((a, c) => a + c.count, 0),
    failed,
    collections,
  };
}