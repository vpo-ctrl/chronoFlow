import AdminDashboard from './pages/AdminDashboard';
import Home from './pages/Home';
import Timesheet from './pages/Timesheet';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "Home": Home,
    "Timesheet": Timesheet,
}

export const pagesConfig = {
    mainPage: "Timesheet",
    Pages: PAGES,
    Layout: __Layout,
};