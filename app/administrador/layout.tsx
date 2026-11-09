import type {ReactNode} from "react";
import AdminShell from "./AdminShell";
import "./dashboard.css";
import "./admin-shell.css";

export default function AdministrationLayout({children}: {children: ReactNode}) {
  return <AdminShell>{children}</AdminShell>;
}
