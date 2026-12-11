import { createHashRouter } from "react-router";
import { PublicPage } from "./publicPage/page/PublicPage";
import { LoginPage } from "./auth/authorization/page/login/page/LoginPage";
import { LayoutPage } from "./portal/layout/LayoutPage";
import { HomePage } from "./portal/pages/home/HomePage";
import { TicketsPage } from "./portal/pages/tickets/TicketsPage";
import { BudgetPage } from "./portal/pages/budget/BudgetPage";
import BudgetDataPage from "./portal/pages/budget/BudgetDataPage";
import BudgetActionDocumentsPage from "./portal/pages/budget/BudgetActionDocumentsPage";
import { PublicRoute } from "./auth/PublicRouter";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import UserManagementPage from "./auth/register/page/UserManagementPage";
import ManualsPage from "./portal/pages/manuals/page/ManualsPage";
import ManualsRegionPage from "./portal/pages/manuals/page/ManualsRegionPage";
import { RegionResume } from "./portal/pages/manuals/components/RegionResume";
import ManualsFacityPage from "./portal/pages/manuals/page/ManualsFacilityPage";
import JobPositionsPage from "./portal/pages/personal/plazas/page/JobPositionsPage";
import CollaboratorPage from "./portal/pages/personal/collaborator/page/CollaboratorPage";
import PersonalPage from "./portal/pages/personal/page/PersonalPage";
import { CollaboratorsPage } from "./portal/pages/personal/collaborators/page/CollaboratorsPage";
import AuthorizationPage from "./auth/authorization/page/AuthorizationPage";
import TravelComissionsLayout from "./portal/pages/travel/page/TravelComissionsLayout";
import TravelReportPage from "./portal/pages/travel/report/page/TravelReportPage";
import TravelReportsPage from "./portal/pages/travel/reports/page/TravelReportsPage";
import ResultsByRegionPage from "./portal/pages/results/page/ResultsByRegionPage";
import ResultsByFacilityPage from "./portal/pages/results/page/ResultsByFacilityPage";
import { ResultRegionResume } from "./portal/pages/results/components/ResultRegionResume";
import MejorasByFacility from "./portal/pages/results/components/MejorasByFacility";
import TicketsByFacility from "./portal/pages/results/components/TicketsByFacility";
import FacilityReportsGanttPage from "./portal/pages/travel/gantt/page/FacilityReportsGanttPage";
import { PermissionRoute } from "./auth/PermissionRoute";
import { PAGE_PERMISSIONS } from "./constants/pagePermissions";
import VacantPositionsReportPage from "./portal/pages/personal/reports/page/VacantPositionsReportPage";
import JobTitlesPage from "./portal/pages/personal/puestos/page/JobTitlesPage";
import MaintenanceSchedulePage from "./portal/pages/manuals/schedule/page/MaintenanceSchedulePage";
import FunctionalMaintenanceProgrammingPage from "./portal/pages/manuals/functional-programming/page/FunctionalMaintenanceProgrammingPage";
import FunctionalMaintenanceCatalogPage from "./portal/pages/manuals/functional-catalog/page/FunctionalMaintenanceCatalogPage";
import CollaboratorsDirectoryPage from "./portal/pages/directory/collaborators/page/CollaboratorsDirectoryPage";
import TravelReportsRegionalSummaryPage from "./portal/pages/travel/regional-summary/page/TravelReportsRegionalSummaryPage";
import TravelRegionalSummaryRoute from "./portal/pages/travel/regional-summary/components/TravelRegionalSummaryRoute";
import InventoryLayout from "./portal/pages/inventory/page/InventoryLayout";
import InventoryDashboardPage from "./portal/pages/inventory/page/InventoryDashboardPage";
import InventoryAssetsPage from "./portal/pages/inventory/page/InventoryAssetsPage";
import InventoryAssetDetailPage from "./portal/pages/inventory/page/InventoryAssetDetailPage";
import InventoryVouchersPage from "./portal/pages/inventory/page/InventoryVouchersPage";
import InventoryMaintenancePage from "./portal/pages/inventory/page/InventoryMaintenancePage";
import InventoryVoucherPrintPage from "./portal/pages/inventory/page/InventoryVoucherPrintPage";
import DailyAdmissionsPage from "./portal/pages/admissions/page/DailyAdmissionsPage";
import MonthlyAdmissionsPage from "./portal/pages/admissions/page/MonthlyAdmissionsPage";
import AuthorizedEventsPage from "./portal/pages/events/page/AuthorizedEventsPage";
import ScheduledInfrastructureWorksPage from "./portal/pages/infrastructure/page/ScheduledInfrastructureWorksPage";
import DafaAvailabilityPage from "./portal/pages/events/page/DafaAvailabilityPage";
import EventAuthorizationsPage from "./portal/pages/events/page/EventAuthorizationsPage";
import ApiCatalogPage from "./portal/pages/data-analysis/ApiCatalogPage";
import { ApiManagementPage } from "./portal/pages/data-analysis/ApiCatalogPage";
import FacilitiesManagementPage from "./portal/pages/directory/facilities/page/FacilitiesManagementPage";
import FacilityAreasPage from "./portal/pages/directory/facilities/areas/page/FacilityAreasPage";
import FacilityAreaSummaryPage from "./portal/pages/directory/facilities/areas/page/FacilityAreaSummaryPage";
import AccesosManagementPage from "./portal/pages/accesses/page/AccesosManagementPage";
import AssistantPage from "./portal/pages/assistant/page/AssistantPage";
import AssistantLogPage from "./portal/pages/assistant-log/page/AssistantLogPage";
import { AdministrationRoute } from "./auth/AdministrationRoute";

export const appRouter = createHashRouter([
  { path: "/", element: <PublicPage /> },
  { path: "/login", element: <PublicRoute><LoginPage /></PublicRoute> },
  {
    path: "home",
    element: <ProtectedRoute><LayoutPage /></ProtectedRoute>,
    children: [
      { index: true, element: <HomePage /> },
      { path: "accesos/gestion", element: <PermissionRoute page={PAGE_PERMISSIONS.accessManagement}><AccesosManagementPage /></PermissionRoute> },
      { path: "tickets", element: <TicketsPage /> },
      { path: "directorio/instalaciones", element: <PublicPage /> },
      { path: "directorio/instalaciones/gestion", element: <PermissionRoute page={PAGE_PERMISSIONS.facilityManagement}><FacilitiesManagementPage /></PermissionRoute> },
      { path: "directorio/instalaciones/areas", element: <PermissionRoute page={PAGE_PERMISSIONS.facilityAreaManagement}><FacilityAreasPage /></PermissionRoute> },
      { path: "directorio/instalaciones/areas/resumen", element: <PermissionRoute page={PAGE_PERMISSIONS.facilityAreaManagement}><FacilityAreaSummaryPage /></PermissionRoute> },
      { path: "directorio/colaboradores", element: <CollaboratorsDirectoryPage /> },
      { path: "presupuesto", element: <BudgetPage /> },
      { path: "presupuesto/acciones", element: <PermissionRoute page={PAGE_PERMISSIONS.budgetActionDocuments}><BudgetActionDocumentsPage /></PermissionRoute> },
      { path: "presupuesto/datos", element: <PermissionRoute page={PAGE_PERMISSIONS.budgetAccount}><BudgetDataPage /></PermissionRoute> },
      {
        path: "manuales", element: <ManualsPage />, children: [
          { path: "programacion", element: <PermissionRoute page={PAGE_PERMISSIONS.functionalMaintenanceProgramming}><FunctionalMaintenanceProgrammingPage /></PermissionRoute> },
          { path: "catalogo", element: <PermissionRoute page={PAGE_PERMISSIONS.functionalMaintenanceCatalog}><FunctionalMaintenanceCatalogPage /></PermissionRoute> },
          { path: "cronograma", element: <PermissionRoute page={PAGE_PERMISSIONS.maintenanceSchedule}><MaintenanceSchedulePage /></PermissionRoute> },
          { path: "reportes", element: <PermissionRoute page={PAGE_PERMISSIONS.maintenanceReports}><RegionResume /></PermissionRoute> },
          { path: ":region", element: <ManualsRegionPage /> },
          { path: "instalacion/:instalacion", element: <ManualsFacityPage /> },
        ],
      },
      {
        path: "resultados", element: <ResultsByRegionPage />, children: [
          { index: true, element: <ResultRegionResume /> },
          { path: ":region", element: <ResultsByFacilityPage /> },
          { path: "mejoras/:instalacion", element: <MejorasByFacility /> },
          { path: "tickets/:instalacion", element: <TicketsByFacility /> },
        ],
      },
      { path: "registro", element: <UserManagementPage /> },
      { path: "autorizaciones", element: <AuthorizationPage /> },
      { path: "ingresos-diarios", element: <PermissionRoute page={PAGE_PERMISSIONS.dailyAdmissions}><DailyAdmissionsPage /></PermissionRoute> },
      { path: "ingresos-mensuales", element: <PermissionRoute page={PAGE_PERMISSIONS.dailyAdmissions}><MonthlyAdmissionsPage /></PermissionRoute> },
      { path: "eventos-autorizados", element: <PermissionRoute page={PAGE_PERMISSIONS.authorizedEvents}><AuthorizedEventsPage /></PermissionRoute> },
      { path: "autorizaciones-eventos", element: <PermissionRoute page={PAGE_PERMISSIONS.eventAuthorizations}><EventAuthorizationsPage /></PermissionRoute> },
      { path: "verificacion-disponibilidad", element: <PermissionRoute page={PAGE_PERMISSIONS.availabilityVerification}><DafaAvailabilityPage /></PermissionRoute> },
      { path: "trabajos-programados", element: <PermissionRoute page={PAGE_PERMISSIONS.scheduledInfrastructureWorks}><ScheduledInfrastructureWorksPage /></PermissionRoute> },
      { path: "analisis-datos", element: <PermissionRoute page={PAGE_PERMISSIONS.apiCatalog}><ApiCatalogPage /></PermissionRoute> },
      { path: "analisis-datos/gestion", element: <PermissionRoute page={PAGE_PERMISSIONS.apiManagement}><ApiManagementPage /></PermissionRoute> },
      { path: "asistente", element: <PermissionRoute page={PAGE_PERMISSIONS.assistant}><AssistantPage /></PermissionRoute> },
      { path: "bitacora-asistente", element: <AdministrationRoute><AssistantLogPage /></AdministrationRoute> },
      {
        path: "personal", element: <PersonalPage />, children: [
          { path: "plazas", element: <JobPositionsPage /> },
          { path: "puestos", element: <JobTitlesPage /> },
          { path: "colaboradores", element: <CollaboratorsPage /> },
          { path: "colaborador/:id", element: <CollaboratorPage /> },
          { path: "reportes", element: <VacantPositionsReportPage /> },
        ],
      },
      {
        path: "visitas", element: <TravelComissionsLayout />, children: [
          { path: "informe/:id", element: <PermissionRoute page={PAGE_PERMISSIONS.travelReports}><TravelReportPage /></PermissionRoute> },
          { path: "informes", element: <PermissionRoute page={PAGE_PERMISSIONS.travelReports}><TravelReportsPage /></PermissionRoute> },
          { path: "cronograma", element: <PermissionRoute page={PAGE_PERMISSIONS.travelSchedule}><FacilityReportsGanttPage /></PermissionRoute> },
          { path: "resumen-regional", element: <TravelRegionalSummaryRoute><TravelReportsRegionalSummaryPage /></TravelRegionalSummaryRoute> },
        ],
      },
      {
        path: "inventario", element: <InventoryLayout />, children: [
          { index: true, element: <PermissionRoute page={PAGE_PERMISSIONS.inventoryAssets}><InventoryDashboardPage /></PermissionRoute> },
          { path: "bienes", element: <PermissionRoute page={PAGE_PERMISSIONS.inventoryAssets}><InventoryAssetsPage /></PermissionRoute> },
          { path: "bienes/:id", element: <PermissionRoute page={PAGE_PERMISSIONS.inventoryAssets}><InventoryAssetDetailPage /></PermissionRoute> },
          { path: "vales", element: <PermissionRoute page={PAGE_PERMISSIONS.inventoryVouchers}><InventoryVouchersPage /></PermissionRoute> },
          { path: "vales/:id/imprimir", element: <PermissionRoute page={PAGE_PERMISSIONS.inventoryVouchers}><InventoryVoucherPrintPage /></PermissionRoute> },
          { path: "mantenimientos", element: <PermissionRoute page={PAGE_PERMISSIONS.inventoryMaintenance}><InventoryMaintenancePage /></PermissionRoute> },
        ],
      },
    ],
  },
]);
