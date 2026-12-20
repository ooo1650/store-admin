import { useState } from "react";
import { PageHeader, Tabs } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { AccountTab } from "./AccountTab";
import { ActivityTab } from "./ActivityTab";
import { ShopTab } from "./ShopTab";
import { TeamTab } from "./TeamTab";

export type Tab = "shop" | "team" | "activity" | "account";

export function SettingsPage() {
  const { isOwner } = useAuth();
  const [tab, setTab] = useState<Tab>(isOwner ? "shop" : "account");
  const tabs: { id: Tab; label: string }[] = isOwner
    ? [
        { id: "shop", label: "Shop" },
        { id: "team", label: "Team" },
        { id: "activity", label: "Activity log" },
        { id: "account", label: "My account" },
      ]
    : [
        { id: "account", label: "My account" },
        { id: "shop", label: "Shop" },
      ];
  return (
    <div className="page page--narrow">
      <PageHeader title="Settings" />
      <Tabs label="Settings" value={tab} onChange={setTab} tabs={tabs} />
      <div className="tab-panel" role="tabpanel">
        {tab === "shop" && <ShopTab readOnly={!isOwner} />}
        {tab === "team" && isOwner && <TeamTab />}
        {tab === "activity" && isOwner && <ActivityTab />}
        {tab === "account" && <AccountTab />}
      </div>
    </div>
  );
}
