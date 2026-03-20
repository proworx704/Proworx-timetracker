import { useQuery } from "convex/react";
import { createContext, useContext } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export interface OrgMembership {
  orgId: Id<"organizations">;
  orgName: string;
  role: "admin" | "worker";
  linkedWorkerId: Id<"workers"> | null;
  logoUrl: string | null;
}

interface OrgContextValue {
  membership: OrgMembership | null;
  isLoading: boolean;
}

const OrgContext = createContext<OrgContextValue>({
  membership: null,
  isLoading: true,
});

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const membership = useQuery(api.organizations.getUserMembership);
  const isLoading = membership === undefined;

  return (
    <OrgContext.Provider
      value={{
        membership: membership ?? null,
        isLoading,
      }}
    >
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg(): OrgContextValue {
  return useContext(OrgContext);
}

/**
 * Use this hook when you know the user has a membership.
 * Throws if no membership found (should only be used inside AppLayout).
 */
export function useRequiredOrg(): OrgMembership {
  const { membership } = useOrg();
  if (!membership) throw new Error("No org membership - this should not happen inside AppLayout");
  return membership;
}
