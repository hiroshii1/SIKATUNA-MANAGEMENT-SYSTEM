
import React, { useState } from "react";
import { Routes, Route, Link, useNavigate, useLocation } from "react-router-dom";
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  Menu,
  MenuItem,
  IconButton,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  Collapse,
  CssBaseline,
  Chip
} from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import DashboardIcon from "@mui/icons-material/Dashboard";
import PeopleIcon from "@mui/icons-material/People";
import HomeIcon from "@mui/icons-material/Home";
import GavelIcon from "@mui/icons-material/Gavel";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import LogoutIcon from "@mui/icons-material/Logout";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import PersonOffIcon from "@mui/icons-material/PersonOff";

import theme from "./theme/theme";

// Pages
import DashboardPage from "./pages/DashboardPage";
import ResidentsPage from "./pages/ResidentsPage";
import HouseholdsPage from "./pages/HouseholdsPage";
import ComplaintPage from "./pages/ComplaintPage";
import AdminUsersPage from "./pages/AdminUsersPage";

// Auth
import Login from "./components/Login";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider, useAuth } from "./components/AuthContext";

// Navigation Bar
function Navigation() {
  const { isAuthenticated, logout, isSuperAdmin, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [residentsAnchor, setResidentsAnchor] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileResidentsOpen, setMobileResidentsOpen] = useState(true);

  const residentsMenuOpen = Boolean(residentsAnchor);
  const isDashboardPage = location.pathname === "/" || location.pathname === "/dashboard";
  const isResidentsPage = location.pathname === "/residents";
  const isHouseholdsPage = location.pathname === "/households";
  const isComplaintsPage = location.pathname === "/complaint";
  const isAdminUsersPage = location.pathname === "/admin/users";
  const residentStatus = new URLSearchParams(location.search).get("status") || "active";

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate("/login");
  };

  const handleResidentsMenuClose = () => {
    setResidentsAnchor(null);
  };

  const handleMobileNavigate = (path) => {
    setMobileOpen(false);
    navigate(path);
  };

  // Hide navbar on login page
  if (location.pathname === "/login") {
    return null;
  }

  // Hide navbar if not authenticated
  if (!isAuthenticated) {
    return null;
  }

  const navButtonSx = (active) => ({
    bgcolor: active ? "#ffffff" : "rgba(255,255,255,0.08)",
    color: active ? "#1565c0" : "#ffffff",
    border: active ? "1px solid #ffffff" : "1px solid rgba(255,255,255,0.18)",
    borderRadius: 2.5,
    px: 2.25,
    py: 1.05,
    fontSize: "0.95rem",
    fontWeight: active ? 700 : 600,
    letterSpacing: 0.25,
    textTransform: "none",
    whiteSpace: "nowrap",
    boxShadow: active ? "0 3px 10px rgba(0, 0, 0, 0.16)" : "none",
    transition: "all 0.2s ease",
    "&:hover": {
      bgcolor: active ? "#f0f7ff" : "rgba(255,255,255,0.2)",
      borderColor: active ? "#ffffff" : "rgba(255,255,255,0.4)",
      transform: "translateY(-1px)",
    },
  });

  return (
    <>
      <AppBar position="sticky" color="primary" elevation={2}>
        <Toolbar
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1.5,
            minHeight: { xs: 64, sm: 76, md: 82 },
            px: { xs: 2, sm: 3, md: 4 },
          }}
        >
          {/* Left: Mobile Menu Button + Brand */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
            <IconButton
              color="inherit"
              edge="start"
              aria-label="open navigation menu"
              onClick={() => setMobileOpen(true)}
              sx={{ display: { xs: "inline-flex", lg: "none" } }}
            >
              <MenuIcon sx={{ fontSize: 28 }} />
            </IconButton>

            <Typography
              variant="h6"
              component={Link}
              to="/dashboard"
              noWrap
              sx={{
                color: "white",
                fontWeight: 800,
                letterSpacing: 0.4,
                fontSize: { xs: "1.05rem", sm: "1.25rem", md: "1.4rem" },
                textDecoration: "none",
              }}
            >
              BARANGAY INFORMATION SYSTEM
            </Typography>
          </Box>

          {/* Right: Desktop Navigation */}
          <Box
            sx={{
              display: { xs: "none", lg: "flex" },
              alignItems: "center",
              gap: 1.25,
              flexShrink: 0,
            }}
          >
            <Typography
              variant="body2"
              sx={{
                color: "rgba(255,255,255,0.92)",
                mr: 1,
                fontSize: "0.95rem",
                whiteSpace: "nowrap",
              }}
            >
              Welcome, <strong>{user?.username}</strong>
              <Typography
                component="span"
                variant="caption"
                sx={{ ml: 0.75, color: "rgba(255,255,255,0.78)", fontSize: "0.82rem" }}
              >
                ({user?.role === "super_admin" ? "Super Admin" : "Sub Admin"})
              </Typography>
            </Typography>

            <Button
              component={Link}
              to="/dashboard"
              startIcon={<DashboardIcon sx={{ fontSize: 21 }} />}
              sx={navButtonSx(isDashboardPage)}
            >
              Dashboard
            </Button>

            <Button
              startIcon={<PeopleIcon sx={{ fontSize: 21 }} />}
              endIcon={<ArrowDropDownIcon />}
              onClick={(event) => setResidentsAnchor(event.currentTarget)}
              sx={navButtonSx(isResidentsPage)}
            >
              Residents
            </Button>
            <Menu
              anchorEl={residentsAnchor}
              open={residentsMenuOpen}
              onClose={handleResidentsMenuClose}
              anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
              transformOrigin={{ vertical: "top", horizontal: "left" }}
              PaperProps={{
                sx: {
                  mt: 1,
                  borderRadius: 2,
                  minWidth: 190,
                  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.14)",
                },
              }}
            >
              <MenuItem
                component={Link}
                to="/residents?status=active"
                selected={isResidentsPage && residentStatus === "active"}
                onClick={handleResidentsMenuClose}
                sx={{ gap: 1.25, py: 1 }}
              >
                <PersonOutlineIcon fontSize="small" color="primary" />
                Active Residents
              </MenuItem>
              <MenuItem
                component={Link}
                to="/residents?status=inactive"
                selected={isResidentsPage && residentStatus === "inactive"}
                onClick={handleResidentsMenuClose}
                sx={{ gap: 1.25, py: 1 }}
              >
                <PersonOffIcon fontSize="small" color="action" />
                Inactive Residents
              </MenuItem>
            </Menu>

            <Button
              component={Link}
              to="/households"
              startIcon={<HomeIcon sx={{ fontSize: 21 }} />}
              sx={navButtonSx(isHouseholdsPage)}
            >
              Households
            </Button>

            <Button
              component={Link}
              to="/complaint"
              startIcon={<GavelIcon sx={{ fontSize: 21 }} />}
              sx={navButtonSx(isComplaintsPage)}
            >
              Complaints
            </Button>

            {isSuperAdmin() && (
              <Button
                component={Link}
                to="/admin/users"
                startIcon={<AdminPanelSettingsIcon sx={{ fontSize: 21 }} />}
                sx={navButtonSx(isAdminUsersPage)}
              >
                User Management
              </Button>
            )}

            <Divider
              orientation="vertical"
              flexItem
              sx={{ mx: 0.75, my: 1, borderColor: "rgba(255,255,255,0.28)" }}
            />

            <Button
              onClick={handleLogout}
              startIcon={<LogoutIcon sx={{ fontSize: 21 }} />}
              sx={{
                bgcolor: "rgba(239, 68, 68, 0.22)",
                color: "#ffffff",
                border: "1px solid rgba(254, 202, 202, 0.45)",
                borderRadius: 2.5,
                px: 2.25,
                py: 1.05,
                fontSize: "0.95rem",
                fontWeight: 600,
                textTransform: "none",
                whiteSpace: "nowrap",
                transition: "all 0.2s ease",
                "&:hover": {
                  bgcolor: "#dc2626",
                  borderColor: "#fecaca",
                  transform: "translateY(-1px)",
                },
              }}
            >
              Logout
            </Button>
          </Box>

          {/* Compact role indicator on tablet/mobile */}
          <Chip
            label={user?.username}
            size="small"
            sx={{
              display: { xs: "inline-flex", lg: "none" },
              bgcolor: "rgba(255,255,255,0.16)",
              color: "white",
              fontWeight: 500,
              maxWidth: 130,
            }}
          />
        </Toolbar>
      </AppBar>

      {/* Mobile / Tablet Navigation Drawer */}
      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        PaperProps={{ sx: { width: 280, maxWidth: "85vw" } }}
      >
        <Box
          sx={{
            p: 2,
            bgcolor: "primary.main",
            color: "white",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" fontWeight="bold" noWrap>
              Barangay System
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.85 }} noWrap display="block">
              {user?.username} • {user?.role === "super_admin" ? "Super Admin" : "Sub Admin"}
            </Typography>
          </Box>
          <IconButton color="inherit" onClick={() => setMobileOpen(false)} size="small">
            <CloseIcon />
          </IconButton>
        </Box>

        <List sx={{ pt: 1 }}>
          <ListItem disablePadding>
            <ListItemButton
              selected={isDashboardPage}
              onClick={() => handleMobileNavigate("/dashboard")}
            >
              <ListItemIcon>
                <DashboardIcon color={isDashboardPage ? "primary" : "inherit"} />
              </ListItemIcon>
              <ListItemText primary="Dashboard" />
            </ListItemButton>
          </ListItem>

          <ListItem disablePadding>
            <ListItemButton onClick={() => setMobileResidentsOpen((prev) => !prev)}>
              <ListItemIcon>
                <PeopleIcon color={isResidentsPage ? "primary" : "inherit"} />
              </ListItemIcon>
              <ListItemText primary="Residents" />
              {mobileResidentsOpen ? <ExpandLess /> : <ExpandMore />}
            </ListItemButton>
          </ListItem>

          <Collapse in={mobileResidentsOpen} timeout="auto" unmountOnExit>
            <List component="div" disablePadding>
              <ListItemButton
                sx={{ pl: 4 }}
                selected={isResidentsPage && residentStatus === "active"}
                onClick={() => handleMobileNavigate("/residents?status=active")}
              >
                <ListItemIcon>
                  <PersonOutlineIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Active Residents" />
              </ListItemButton>
              <ListItemButton
                sx={{ pl: 4 }}
                selected={isResidentsPage && residentStatus === "inactive"}
                onClick={() => handleMobileNavigate("/residents?status=inactive")}
              >
                <ListItemIcon>
                  <PersonOffIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Inactive Residents" />
              </ListItemButton>
            </List>
          </Collapse>

          <ListItem disablePadding>
            <ListItemButton
              selected={isHouseholdsPage}
              onClick={() => handleMobileNavigate("/households")}
            >
              <ListItemIcon>
                <HomeIcon color={isHouseholdsPage ? "primary" : "inherit"} />
              </ListItemIcon>
              <ListItemText primary="Households" />
            </ListItemButton>
          </ListItem>

          <ListItem disablePadding>
            <ListItemButton
              selected={isComplaintsPage}
              onClick={() => handleMobileNavigate("/complaint")}
            >
              <ListItemIcon>
                <GavelIcon color={isComplaintsPage ? "primary" : "inherit"} />
              </ListItemIcon>
              <ListItemText primary="Complaints" />
            </ListItemButton>
          </ListItem>

          {isSuperAdmin() && (
            <ListItem disablePadding>
              <ListItemButton
                selected={isAdminUsersPage}
                onClick={() => handleMobileNavigate("/admin/users")}
              >
                <ListItemIcon>
                  <AdminPanelSettingsIcon color={isAdminUsersPage ? "primary" : "inherit"} />
                </ListItemIcon>
                <ListItemText primary="User Management" />
              </ListItemButton>
            </ListItem>
          )}
        </List>

        <Divider sx={{ mt: "auto" }} />
        <List>
          <ListItem disablePadding>
            <ListItemButton onClick={handleLogout}>
              <ListItemIcon>
                <LogoutIcon color="error" />
              </ListItemIcon>
              <ListItemText primary="Logout" primaryTypographyProps={{ color: "error.main" }} />
            </ListItemButton>
          </ListItem>
        </List>
      </Drawer>
    </>
  );
}

// App Content
function AppContent() {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        minHeight: "100vh",
        bgcolor: "grey.50",
        overflowX: "hidden",
      }}
    >
      <Navigation />

      <Box
        component="main"
        sx={{
          flex: 1,
          width: "100%",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Routes>
          {/* LOGIN PAGE */}
          <Route path="/login" element={<Login />} />

          {/* DEFAULT ROUTE -> DASHBOARD */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />

          {/* DASHBOARD */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />

          {/* RESIDENTS */}
          <Route
            path="/residents"
            element={
              <ProtectedRoute>
                <ResidentsPage />
              </ProtectedRoute>
            }
          />

          {/* HOUSEHOLDS */}
          <Route
            path="/households"
            element={
              <ProtectedRoute>
                <HouseholdsPage />
              </ProtectedRoute>
            }
          />

          {/* COMPLAINTS */}
          <Route
            path="/complaint"
            element={
              <ProtectedRoute>
                <ComplaintPage />
              </ProtectedRoute>
            }
          />

          {/* SUPER ADMIN ONLY */}
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute requireSuperAdmin={true}>
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </Box>
    </Box>
  );
}

// Main App Wrapper
export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}

