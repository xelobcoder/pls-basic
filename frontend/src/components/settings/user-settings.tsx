import { useState, useEffect, useCallback } from "react"
import { Button } from "react-bootstrap"
import { customFetch, customPost, customPut } from "@/lib/api"
import { useApp } from "@/context/AppContext"
import { PrimeTable } from "@/components/prime-table/PrimeTable"
import { ColumnDef } from "@tanstack/react-table"
import { Plus, Pencil, ShieldAlert } from "lucide-react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { UserFormDialog } from "./user-form-dialog"
import { toast } from "sonner"
import styles from "./user-settings.module.css"

export enum RoleType {
  Scientist = "scientist",
  Admin = "admin",
  Manager = "manager",
  FrontDesk = "frontdesk",
  Sonographer = "sonographer",
  SuperAdmin = "superadmin",
  Developer = "developer"
}

export interface Role {
  id: number
  username: string
  role: RoleType
  password: string
  employeeId: number
  mobile: string
  status: number
}

export const roleFormSchema = z.object({
  id: z.number().optional(),
  username: z.string().min(2, "Username must be at least 2 characters"),
  role: z.enum(["scientist", "admin", "manager", "frontdesk", "sonographer", "developer"]),
  password: z
    .string()
    .refine(
      (val) => val === "" || (val.length >= 12 && val.length <= 72),
      "Password must be 12-72 characters (or leave blank when editing)"
    ),
  mobile: z.string().regex(/^\+?[1-9]\d{1,14}$/, "Invalid mobile number"),
})

export default function UserSettings() {
  const { user } = useApp()
  const canManageUsers = ["admin", "manager", "superadmin", "developer"].includes(user?.role || "")
  const [roles, setRoles] = useState<Role[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedRole, setSelectedRole] = useState<Role | null>(null)
  const [showAll, setShowAll] = useState(false)

  const form = useForm<z.infer<typeof roleFormSchema>>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: {
      id: undefined,
      username: "",
      role: "scientist",
      password: "",
      mobile: "",
    },
  })

  const fetchRoles = useCallback(async () => {
    if (!canManageUsers) {
      setIsLoading(false)
      return
    }
    try {
      setIsLoading(true)
      const path = showAll ? '/roles/all' : '/roles'
      const response = await customFetch<Role[]>({ path })
      setRoles(response)
    } catch {
      toast.error("Failed to fetch users")
    } finally {
      setIsLoading(false)
    }
  }, [showAll, canManageUsers])

  useEffect(() => {
    void fetchRoles()
  }, [fetchRoles])

  function handleEdit(role: Role) {
    if (role.role === RoleType.SuperAdmin) {
      toast.error("Super Admin accounts cannot be modified here")
      return
    }
    setSelectedRole(role)
    form.reset({
      username: role.username,
      role: role.role as z.infer<typeof roleFormSchema>["role"],
      mobile: role.mobile,
      password: "",
      id: role.employeeId
    })
    setIsDialogOpen(true)
  }

  async function handleToggleActive(role: Role) {
    const action = role.status === 1 ? 'deactivate' : 'activate'
    try {
      setIsLoading(true)
      await customPut({
        path: `/roles/${role.employeeId}/${action}`,
        headers: {
          'Content-Type': 'application/json'
        }
      })
      await fetchRoles()
      toast.success(`User ${action}d successfully`)
    } catch {
      toast.error(`Failed to ${action} user`)
      console.error(`Error ${role.status === 1 ? 'deactivating' : 'activating'} user:`)
    } finally {
      setIsLoading(false)
    }
  }

  const roleLabels: Record<RoleType, string> = {
    [RoleType.Scientist]: "Scientist",
    [RoleType.Admin]: "Admin",
    [RoleType.Manager]: "Manager",
    [RoleType.FrontDesk]: "Front Desk",
    [RoleType.Sonographer]: "Sonographer",
    [RoleType.SuperAdmin]: "Super Admin",
    [RoleType.Developer]: "Developer",
  }

  const columns: ColumnDef<Role>[] = [
    { accessorKey: "username", header: "Username" },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => <span className={styles.roleBadge}>{roleLabels[row.original.role]}</span>,
    },
    {
      accessorKey: "mobile",
      header: "Mobile",
      cell: ({ row }) => row.original.mobile || <span className="text-muted">Not provided</span>,
    },
    {
      accessorKey: "active",
      header: "Status",
      cell: ({ row }) => (
        <span className={`${styles.statusBadge} ${row.original.status === 1 ? styles.active : styles.inactive}`}>
          <span className={styles.statusDot} aria-hidden="true" />
          {row.original.status === 1 ? "Active" : "Inactive"}
        </span>
      )
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const role = row.original
        return (
          <div className="d-flex align-items-center gap-2">
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => handleEdit(role)}
              aria-label={`Edit ${role.username}`}
              title={`Edit ${role.username}`}
            >
              <Pencil size={16} aria-hidden="true" />
            </Button>
            <Button
              variant={role.status === 1 ? "outline-danger" : "outline-primary"}
              size="sm"
              onClick={() => handleToggleActive(role)}
              aria-label={`${role.status === 1 ? "Deactivate" : "Activate"} ${role.username}`}
            >
              {role.status === 1 ? "Deactivate" : "Activate"}
            </Button>
          </div>
        )
      },
    },
  ]

  async function onSubmit(values: z.infer<typeof roleFormSchema>) {
    try {
      setIsLoading(true)
      const payload = {
        username: values.username,
        role: values.role,
        password: values.password,
        mobile: values.mobile,
        employeeId: values.id
      }

      if (selectedRole) {
        await customPut<Role>({
          path: `/roles/${selectedRole.employeeId}`,
          body: payload,
          headers: {
            'Content-Type': 'application/json'
          }
        })
        toast.success("User updated successfully")
      } else {
        if (!values.password || values.password.length < 12) {
          form.setError("password", { message: "Password must be at least 12 characters" })
          return
        }
        await customPost<Role>({
          path: '/roles',
          body: payload,
          headers: {
            'Content-Type': 'application/json'
          }
        })
        toast.success("User created successfully")
      }

      await fetchRoles()
      setIsDialogOpen(false)
      setSelectedRole(null)
      form.reset()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save user")
    } finally {
      setIsLoading(false)
    }
  }

  if (!canManageUsers) {
    return (
      <div className="pls-card p-5 text-center">
        <ShieldAlert size={36} className="text-muted mb-2 opacity-75" />
        <h2 className="h6 fw-bold mb-1">Access Restricted</h2>
        <p className="small text-muted mb-0">
          Only administrators and managers can view or manage staff user accounts.
        </p>
      </div>
    )
  }

  return (
    <div className="pls-form-surface">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 pb-3 mb-3 border-bottom">
        <div>
          <h2 className="h5 fw-bold mb-1" style={{ color: '#111827' }}>User Management</h2>
          <div className={styles.description}>Manage staff accounts, roles, and access status.</div>
        </div>
        <div className="d-flex gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => setShowAll(!showAll)}
            aria-pressed={showAll}
          >
            {showAll ? "Show Active Only" : "Show All Users"}
          </Button>
          <Button variant="primary" size="sm" onClick={() => setIsDialogOpen(true)}>
            <Plus className="me-2" size={16} />
            Add User
          </Button>
        </div>
      </div>
      <PrimeTable
        columns={columns}
        data={roles}
        wrapperClassName={styles.tableWrapper}
        pageCount={1}
        pagination={{ pageIndex: 0, pageSize: roles.length }}
        onPaginationChange={() => { }}
        isLoading={isLoading}
      />
      <UserFormDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        form={form}
        onSubmit={onSubmit}
        isLoading={isLoading}
        selectedRole={selectedRole}
      />
    </div>
  )
}