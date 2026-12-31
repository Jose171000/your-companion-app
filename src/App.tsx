import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/contexts/AuthContext";
import { SesionOcupada } from "@/components/auth/SesionOcupada";
import { StoreProvider } from "@/contexts/StoreContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import PublicStore from "./pages/PublicStore";
import AcceptInvitation from "./pages/AcceptInvitation";
import OauthAuthorize from "./pages/OauthAuthorize";
import RegisterInvited from "./pages/RegisterInvited";
import EnlaceDeReferido from "./pages/EnlaceDeReferido";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StoreProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <SesionOcupada />
          <BrowserRouter>
            <ErrorBoundary>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              {/* Enlace personal de quien recomienda Synkro */}
              <Route path="/r/:codigo" element={<EnlaceDeReferido />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              {/* Información general de una tienda: pública, sin sesión */}
              <Route path="/t/:token" element={<PublicStore />} />
              {/* Destino del enlace del correo de invitación */}
              <Route path="/invitacion" element={<AcceptInvitation />} />
              <Route path="/invitacion/registro" element={<RegisterInvited />} />
              {/* Pantalla de permiso de un asistente de IA (OAuth del MCP) */}
              <Route path="/oauth/authorize" element={<ProtectedRoute><OauthAuthorize /></ProtectedRoute>} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Index />
                  </ProtectedRoute>
                }
              />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            </ErrorBoundary>
          </BrowserRouter>
        </TooltipProvider>
        </StoreProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
