import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import useAuth from "./auth/useAuth";
import AppLayout from "./components/AppLayout/AppLayout";
import { centerModules } from "./config/modules";
import BranchCheck from "./pages/BranchCheck";
import ChecklistMaster from "./pages/ChecklistMaster";
import Dashboard from "./pages/Dashboard";
import Drive from "./pages/Drive";
import Finance from "./pages/Finance";
import GlobalProducts from "./pages/GlobalProducts";
import GlobalStocks from "./pages/GlobalStocks";
import GlobalFinishings from "./pages/GlobalFinishings";
import GlobalStockMasters from "./pages/GlobalStockMasters";
import Login from "./pages/Login";
import LaserConversions from "./pages/LaserConversions";
import Maklun from "./pages/Maklun";
import Analysis from "./pages/Analysis";
import Activities from "./pages/Activities";
import LoginActivity from "./pages/LoginActivity";
import ProductHistory from "./pages/ProductHistory";
import AdministratorAccess from "./pages/AdministratorAccess";
import Helpdesk from "./pages/Helpdesk";
import Tutorials from "./pages/Tutorials";
import Module from "./pages/Module";
import Orders from "./pages/Orders";
import Order from "./pages/Order";
import PackagePrices from "./pages/PackagePrices";
import PriceTiers from "./pages/PriceTiers";
import Promotions from "./pages/Promotions";
import Productions from "./pages/Productions";
import Receivables from "./pages/Receivables";
import Products from "./pages/Products";
import ProductVariants from "./pages/ProductVariants";
import Stores from "./pages/Stores";
import Transactions from "./pages/Transactions";
import Users from "./pages/Users";

function ProtectedRoute() {
    const { authenticated, loading } = useAuth();

    if (loading) return <div className="app-loading">Memuat sesi...</div>;
    if (!authenticated) return <Navigate to="/login" replace />;
    return <Outlet />;
}

function AppRoutes() {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                    <Route
                        index
                        element={<Navigate to="/dashboard" replace />}
                    />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/branch_check" element={<BranchCheck />} />
                    <Route
                        path="/checklist_master"
                        element={<ChecklistMaster />}
                    />
                    <Route path="/drive" element={<Drive />} />
                    <Route path="/orders" element={<Orders />} />
                    <Route path="/products" element={<Products />} />
                    <Route
                        path="/global-products"
                        element={<GlobalProducts />}
                    />
                    <Route path="/global-stocks" element={<GlobalStocks />} />
                    <Route
                        path="/global-finishings"
                        element={<GlobalFinishings />}
                    />
                    <Route
                        path="/global-stock-masters"
                        element={<GlobalStockMasters />}
                    />
                    <Route
                        path="/product-variants"
                        element={<ProductVariants />}
                    />
                    <Route
                        path="/laser-conversions"
                        element={<LaserConversions />}
                    />
                    <Route path="/package-prices" element={<PackagePrices />} />
                    <Route path="/price-tiers" element={<PriceTiers />} />
                    <Route path="/promotions" element={<Promotions />} />
                    <Route path="/order" element={<Order />} />
                    <Route path="/maklun" element={<Maklun />} />
                    <Route path="/analysis" element={<Analysis />} />
                    <Route path="/activities" element={<Activities />} />
                    <Route path="/login-activity" element={<LoginActivity />} />
                    <Route
                        path="/product-history"
                        element={<ProductHistory />}
                    />
                    <Route
                        path="/administrator-access"
                        element={<AdministratorAccess />}
                    />
                    <Route path="/helpdesk" element={<Helpdesk />} />
                    <Route path="/tutorials" element={<Tutorials />} />
                    <Route path="/stores" element={<Stores />} />
                    <Route path="/transactions" element={<Transactions />} />
                    <Route path="/finance" element={<Finance />} />
                    <Route path="/piutang" element={<Receivables />} />
                    <Route path="/production" element={<Productions />} />
                    <Route path="/productions" element={<Productions />} />
                    <Route path="/users" element={<Users />} />
                    {centerModules
                        .filter(
                            (module) =>
                                module.path !== "order" &&
                                module.path !== "products" &&
                                module.path !== "global-products" &&
                                module.path !== "global-stocks" &&
                                module.path !== "global-finishings" &&
                                module.path !== "global-stock-masters" &&
                                module.path !== "product-variants" &&
                                module.path !== "laser-conversions" &&
                                module.path !== "package-prices" &&
                                module.path !== "price-tiers" &&
                                module.path !== "promotions" &&
                                module.path !== "stores" &&
                                module.path !== "transactions" &&
                                module.path !== "finance" &&
                                module.path !== "piutang" &&
                                module.path !== "production" &&
                                module.path !== "branch_check" &&
                                module.path !== "checklist_master" &&
                                module.path !== "users" &&
                                module.path !== "drive" &&
                                module.path !== "orders" &&
                                module.path !== "maklun" &&
                                module.path !== "analysis" &&
                                module.path !== "activities" &&
                                module.path !== "login-activity" &&
                                module.path !== "product-history" &&
                                module.path !== "administrator-access" &&
                                module.path !== "helpdesk" &&
                                module.path !== "tutorials",
                        )
                        .map((module) => (
                            <Route
                                key={module.path}
                                path={`/${module.path}`}
                                element={
                                    <Module
                                        title={module.title}
                                        description={module.description}
                                        endpoint={module.endpoint}
                                        actions={module.actions}
                                    />
                                }
                            />
                        ))}
                </Route>
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
    );
}

export default function App() {
    return (
        <AuthProvider>
            <AppRoutes />
        </AuthProvider>
    );
}
