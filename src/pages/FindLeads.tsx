import React, { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { FindLeadsCard } from "@/components/leads/FindLeadsCard";
import { SearchesTable } from "@/components/leads/SearchesTable";
import { SearchLeadsView } from "@/components/leads/SearchLeadsView";
import { useGetLeadSearchesQuery } from "@/store/api/leadsApi";

// Set by the searches table when it opens a search, so the title shows at once.
interface OpenSearchState {
  keyword?: string;
  location?: string;
}

const FindLeads: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const jobId = params.get("jobId") || undefined;
  const opened = useLocation().state as OpenSearchState | null;

  // Opened from an old /leads link or a new tab, so without that state: look
  // the search up in the first page of "Your searches" (the request the table
  // makes, so usually already cached). Not found: the title is just "Leads".
  const { data: searches } = useGetLeadSearchesQuery(
    { page: 1, limit: 10 },
    { skip: !jobId || !!opened?.keyword },
  );
  const found = searches?.data.find((s) => s.jobId === jobId);

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header />
        <main className="flex-1 overflow-auto p-4 sm:p-6 space-y-6">
          {jobId ? (
            // One search's leads, full width, in place of the form and list.
            <SearchLeadsView
              key={jobId}
              jobId={jobId}
              keyword={opened?.keyword ?? found?.keyword}
              location={opened?.location ?? found?.location}
              onBack={() => navigate("/find-leads")}
            />
          ) : (
            <div className="max-w-5xl mx-auto w-full space-y-6">
              <FindLeadsCard />
              <SearchesTable />
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default FindLeads;
