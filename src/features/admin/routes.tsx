"use client";

import { MonitorsView } from "./monitors";
import { UsersView } from "./users";

export function AdminUsersRoute() {
  return <UsersView />;
}

export function AdminMonitorsRoute() {
  return <MonitorsView />;
}
