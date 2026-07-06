import { useState, useEffect } from "react"
import { Card, Button } from "react-bootstrap"
import { customFetch, customPost, customPut, customDelete } from "@/lib/api"
import { PrimeTable } from "@/components/prime-table/PrimeTable"
import { ColumnDef } from "@tanstack/react-table"
import { Plus, Pencil, Trash } from "lucide-react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { UserFormDialog } from "./user-form-dialog"
import { toast } from "sonner"

export enum RoleType {
  Scientist = "scientist",
  Admin = "admin",
  Manager = "manager",
  FrontDesk = "frontdesk"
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
  role: z.enum(["scientist", "admin", "manager", "frontdesk"]),
  password: z.string().min(6, "Password must be at least 6 characters"),
  mobile: z.string().regex(/^\+?[1-9]\d{1,14}$/, "Invalid mobile number"),
})

export default function UserSettings() {
  const [roles, setRoles] = useState<Role[]>([])
  const [isLoading, setIsLoading] = useState(false)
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

  useEffect(() => {
    fetchRoles()
  }, [showAll])

  async function fetchRoles() {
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
  }

  function handleEdit(role: Role) {
    setSelectedRole(role)
    form.reset({
      username: role.username,
      role: role.role,
      mobile: role.mobile,
      password: "",
      id: role.employeeId
    })
    setIsDialogOpen(true)
  }

  async function handleDelete(role: Role) {
    try {
      setIsLoading(true)
      await customDelete({ path: `/roles/${role.employeeId}` })
      await fetchRoles()
      toast.success("User deleted successfully")
    } catch {
      toast.error("Failed to delete user")
    } finally {
      setIsLoading(false)
    }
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

  const columns: ColumnDef<Role>[] = [
    { accessorKey: "username", header: "Username" },
    { accessorKey: "role", header: "Role" },
    { accessorKey: "mobile", header: "Mobile" },
    {
      accessorKey: "active",
      header: "Status",
      cell: ({ row }) => (
        <span className={row.original.status === 1 ? "text-success" : "text-danger"}>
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
            <Button variant="outline-secondary" size="sm" onClick={() => handleEdit(role)}>
              <Pencil size={16} />
            </Button>
            <Button
              variant={role.status === 1 ? "outline-danger" : "outline-primary"}
              size="sm"
              onClick={() => handleToggleActive(role)}
            >
              {role.status === 1 ? "Deactivate" : "Activate"}
            </Button>
            <Button variant="outline-danger" size="sm" onClick={() => handleDelete(role)}>
              <Trash size={16} />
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
    } catch {
      toast.error("Failed to save user")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card>
      <Card.Header>
        <div className="d-flex justify-content-between align-items-center">
          <div>
            <Card.Title>User Management</Card.Title>
            <div className="text-muted small">Manage system users and their access</div>
          </div>
          <div className="d-flex gap-2">
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Show Active Only" : "Show All Users"}
            </Button>
            <Button variant="outline-primary" size="sm" onClick={() => setIsDialogOpen(true)}>
              <Plus className="me-2" size={16} />
              Add User
            </Button>
          </div>
        </div>
      </Card.Header>
      <Card.Body>
        <PrimeTable
          columns={columns}
          data={roles}
          pageCount={1}
          pagination={{ pageIndex: 0, pageSize: roles.length }}
          onPaginationChange={() => { }}
          isLoading={isLoading}
        />
      </Card.Body>
      <UserFormDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        form={form}
        onSubmit={onSubmit}
        isLoading={isLoading}
        selectedRole={selectedRole}
      />
    </Card>
  )
}