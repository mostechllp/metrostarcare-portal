// Centralized salary visibility guard for Hospital HRMS.
// Only Super Admin, HR, Finance/Accounts, or Admin (read-only monitor) can view salary data.
export const canViewSalary = (user) => {
  if (!user) return false;
  const type = String(user.type || "").toLowerCase().trim();
  const roleName = String(user.role?.name || user.role_name || "").toLowerCase().trim();

  if (["super_admin", "hr", "finance", "admin"].includes(type)) {
    return true;
  }

  return (
    roleName.includes("super admin") ||
    roleName.includes("hr") ||
    roleName.includes("finance") ||
    roleName.includes("account")
  );
};
