import { OrganizationContainer } from "@/components/organizations/organization-container"
import { useRouter } from "next/router"


export default function EditOrganizationPage() {
  const id = useRouter().query.id as string;
  return <OrganizationContainer id={id} />
}