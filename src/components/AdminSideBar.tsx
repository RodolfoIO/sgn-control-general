import {
  Bot,
  BriefcaseBusiness,
  BuildingIcon,
  CalendarIcon,
  ChartAreaIcon,
  ChartNoAxesCombined,
  CalendarCheck2,
  ClipboardList,
  ChevronRight,
  LinkIcon,
  NotebookIcon,
  PackageSearch,
  TicketIcon,
  UsersIcon,
  Wrench,
  Database,
  Network,
  Table2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router";
import { useEffect, useMemo } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useFacilities } from "@/hooks/useFacilities";
import { useAuthStore } from "@/store/auth.store";
import { usePermissionStore } from "@/store/permissions.store";
import type { PermissionResponse } from "@/interfaces/permissions.response";
import { ADMIN_ROLE, HERO_ROLE, PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { canViewTravelRegionalSummary } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";
import { UserAvatar } from "./UserAvatar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./ui/collapsible";

interface MenuItem {
  name: string;
  title: string;
  url: string;
  icon: LucideIcon;
  requiresPermission?: boolean;
  requiresExplicitPermission?: boolean;
  requiresTravelRegionalSummaryAccess?: boolean;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

const menuGroups: MenuGroup[] = [
  { title: "General", items: [
    { name: "accesos", title: "Accesos", url: "/home", icon: LinkIcon },
    { name: "tickets", title: "Tickets", url: "/home/tickets", icon: TicketIcon },
  ] },
  { title: "Directorio SGN", items: [
    { name: "directorio", title: "Instalaciones", url: "/home/directorio/instalaciones", icon: BuildingIcon },
    { name: PAGE_PERMISSIONS.facilityManagement, title: "Gestión de instalaciones", url: "/home/directorio/instalaciones/gestion", icon: BuildingIcon, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.facilityAreaManagement, title: "Áreas de instalaciones", url: "/home/directorio/instalaciones/areas", icon: Network, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.facilityAreaManagement, title: "Resumen de áreas", url: "/home/directorio/instalaciones/areas/resumen", icon: Table2, requiresExplicitPermission: true },
    { name: "directorio de colaboradores", title: "Colaboradores", url: "/home/directorio/colaboradores", icon: UsersIcon, requiresPermission: false },
  ] },
  { title: "Presupuesto", items: [
    { name: PAGE_PERMISSIONS.budgetAccount, title: "Estado de cuenta", url: "/home/presupuesto", icon: ChartAreaIcon },
    { name: PAGE_PERMISSIONS.budgetActionDocuments, title: "Documentos por acción", url: "/home/presupuesto/acciones", icon: Table2, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.budgetAccount, title: "Datos presupuestarios", url: "/home/presupuesto/datos", icon: Database },
  ] },
  { title: "Personal", items: [
    { name: "colaboradores", title: "Colaboradores", url: "/home/personal/colaboradores", icon: UsersIcon },
    { name: "plazas", title: "Plazas", url: "/home/personal/plazas", icon: BuildingIcon },
    { name: PAGE_PERMISSIONS.jobTitles, title: "Puestos", url: "/home/personal/puestos", icon: BriefcaseBusiness },
    { name: PAGE_PERMISSIONS.personalReports, title: "Reportes", url: "/home/personal/reportes", icon: NotebookIcon },
  ] },
  { title: "Mantenimiento", items: [
    { name: PAGE_PERMISSIONS.maintenanceReports, title: "Reportes", url: "/home/manuales/reportes", icon: NotebookIcon },
    { name: PAGE_PERMISSIONS.functionalMaintenanceProgramming, title: "Programación", url: "/home/manuales/programacion", icon: CalendarIcon, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.functionalMaintenanceCatalog, title: "Catálogo de trabajos", url: "/home/manuales/catalogo", icon: Wrench, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.maintenanceSchedule, title: "Cronograma", url: "/home/manuales/cronograma", icon: NotebookIcon },
  ] },
  { title: "Administración", items: [
    { name: "registro de usuarios", title: "Registro de Usuarios", url: "/home/registro", icon: UsersIcon },
    { name: "autorizaciones", title: "Autorizaciones", url: "/home/autorizaciones", icon: LinkIcon },
    { name: PAGE_PERMISSIONS.accessManagement, title: "Gestión de accesos", url: "/home/accesos/gestion", icon: LinkIcon, requiresExplicitPermission: true },
  ] },
  { title: "Visitas", items: [
    { name: PAGE_PERMISSIONS.travelReports, title: "Informes de visita", url: "/home/visitas/informes", icon: BriefcaseBusiness },
    { name: PAGE_PERMISSIONS.travelSchedule, title: "Cronograma de reportes", url: "/home/visitas/cronograma", icon: CalendarIcon },
    { name: PAGE_PERMISSIONS.travelSchedule, title: "Resumen regional", url: "/home/visitas/resumen-regional", icon: ChartAreaIcon, requiresTravelRegionalSummaryAccess: true },
  ] },
  { title: "Inventario", items: [
    { name: PAGE_PERMISSIONS.inventoryAssets, title: "Bienes", url: "/home/inventario/bienes", icon: PackageSearch, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.inventoryVouchers, title: "Vales", url: "/home/inventario/vales", icon: NotebookIcon, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.inventoryMaintenance, title: "Mantenimientos", url: "/home/inventario/mantenimientos", icon: Wrench, requiresExplicitPermission: true },
  ] },
  { title: "Resultados", items: [
    { name: "informe de resultados", title: "Informe de resultados", url: "/home/resultados", icon: NotebookIcon },
  ] },
  { title: "Ingreso de personas", items: [
    { name: PAGE_PERMISSIONS.dailyAdmissions, title: "Ingresos diarios", url: "/home/ingresos-diarios", icon: ChartNoAxesCombined },
    { name: PAGE_PERMISSIONS.dailyAdmissions, title: "Visualización mensual", url: "/home/ingresos-mensuales", icon: ChartAreaIcon },
  ] },
  { title: "Calendario de eventos", items: [
    { name: PAGE_PERMISSIONS.authorizedEvents, title: "Eventos autorizados", url: "/home/eventos-autorizados", icon: CalendarCheck2, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.eventAuthorizations, title: "Autorizaciones", url: "/home/autorizaciones-eventos", icon: ClipboardList, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.availabilityVerification, title: "Verificación de disponibilidades", url: "/home/verificacion-disponibilidad", icon: CalendarCheck2, requiresExplicitPermission: true },
  ] },
  { title: "Intervenciones", items: [
    { name: PAGE_PERMISSIONS.scheduledInfrastructureWorks, title: "Trabajos programados", url: "/home/trabajos-programados", icon: ClipboardList, requiresExplicitPermission: true },
  ] },
  { title: "Análisis de datos", items: [
    { name: PAGE_PERMISSIONS.apiCatalog, title: "Catálogo de APIs", url: "/home/analisis-datos", icon: Database, requiresExplicitPermission: true },
    { name: PAGE_PERMISSIONS.apiManagement, title: "Gestionar APIs", url: "/home/analisis-datos/gestion", icon: Database, requiresExplicitPermission: true },
  ] },
  { title: "Asistente", items: [
    { name: PAGE_PERMISSIONS.assistant, title: "Asistente de consultas", url: "/home/asistente", icon: Bot, requiresExplicitPermission: true },
    // No existe como página con permiso: solo la ven los roles de administración.
    { name: "bitacora del asistente", title: "Bitácora del asistente", url: "/home/bitacora-asistente", icon: ClipboardList },
  ] },
];

const removeEmptyGroups = (groups: MenuGroup[]) => groups.filter((group) => group.items.length > 0);

const accessPages = (groups: MenuGroup[], permissions: PermissionResponse[]) => {
  const permissionMap = new Map(permissions.map((permission) => [permission.pagina, permission]));
  return removeEmptyGroups(groups.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.requiresPermission === false || permissionMap.get(item.name)?.permiso_ver),
  })));
};

const filterRegionalSummaryAccess = (groups: MenuGroup[], canViewSummary: boolean) =>
  removeEmptyGroups(groups.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.requiresTravelRegionalSummaryAccess || canViewSummary),
  })));

export const AdminSidebar = () => {
  const user = useAuthStore((state) => state.user);
  const { open, isMobile, setOpenMobile } = useSidebar();
  const { permissions } = usePermissionStore((state) => state);
  const { facilitiesData } = useFacilities();
  const { pathname } = useLocation();

  // En móvil el sidebar es un Sheet: ciérralo al navegar para no tapar la página.
  useEffect(() => {
    if (isMobile) setOpenMobile(false);
  }, [pathname, isMobile, setOpenMobile]);

  const allowedGroups = useMemo(() => {
    if (!user) return [];

    const canViewSummary = canViewTravelRegionalSummary(facilitiesData, user);
    if (user.rol === HERO_ROLE) return filterRegionalSummaryAccess(menuGroups, canViewSummary);

    if (user.rol === ADMIN_ROLE) {
      const permissionMap = new Map(permissions.map((permission) => [permission.pagina, permission]));
      const groupsWithoutTravelReports = removeEmptyGroups(menuGroups.map((group) => ({
        ...group,
        items: group.items.filter((item) =>
          item.name !== PAGE_PERMISSIONS.travelReports &&
          (!item.requiresExplicitPermission || permissionMap.get(item.name)?.permiso_ver),
        ),
      })));
      return filterRegionalSummaryAccess(groupsWithoutTravelReports, canViewSummary);
    }

    return filterRegionalSummaryAccess(accessPages(menuGroups, permissions), canViewSummary);
  }, [facilitiesData, permissions, user]);

  if (!user) {
    return (
      <Sidebar collapsible="icon">
        <SidebarHeader className="border-b border-gray-200 px-4 py-3 h-20 flex items-center justify-center"><h1 className="text-xl font-semibold text-center">{open ? "Subgerencia de Gestión Nacional" : "SGN"}</h1></SidebarHeader>
        <SidebarContent><SidebarGroup><SidebarGroupLabel>General</SidebarGroupLabel><SidebarGroupContent><SidebarMenu><SidebarMenuItem><SidebarMenuButton asChild><Link to="/home/tickets"><TicketIcon /><span>Tickets</span></Link></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarGroupContent></SidebarGroup></SidebarContent>
        <SidebarFooter><UserAvatar user={user} /></SidebarFooter>
      </Sidebar>
    );
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-gray-200 px-4 py-3 h-20 flex items-center justify-center"><h1 className="text-xl font-semibold text-center">{open ? "Subgerencia de Gestión Nacional" : "SGN"}</h1></SidebarHeader>
      <SidebarContent>
        {allowedGroups.map((group) => (
          <Collapsible key={group.title} defaultOpen={false} className="group/collapsible">
            <SidebarGroup>
              <CollapsibleTrigger asChild className="text-xl">
                <SidebarGroupLabel className="flex items-center justify-between cursor-pointer hover:bg-accent rounded-md px-2 py-2 transition-colors"><span>{group.title}</span><ChevronRight className="h-4 w-4 transition-transform group-data-[state=open]/collapsible:rotate-90" /></SidebarGroupLabel>
              </CollapsibleTrigger>
              <CollapsibleContent><SidebarGroupContent><SidebarMenu>
                {group.items.map((item) => <SidebarMenuItem key={item.title}><SidebarMenuButton asChild><Link to={item.url}><item.icon /><span>{item.title}</span></Link></SidebarMenuButton></SidebarMenuItem>)}
              </SidebarMenu></SidebarGroupContent></CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        ))}
      </SidebarContent>
      <SidebarFooter><UserAvatar user={user} /></SidebarFooter>
    </Sidebar>
  );
};
