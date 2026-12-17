import { useEffect, useState } from 'react';
import { HashRouter, Route, Routes, Navigate } from 'react-router-dom';
import { seedIfNeeded } from './db/seed';
import { migrateData } from './db/migrate';
import { syncGoalPoints } from './db/repo';
import { useApplyTheme } from './lib/theme';
import { CelebrateProvider } from './ui/Celebrate';
import { Shell } from './ui/Shell';
import { Anio } from './screens/Anio';
import { Mes } from './screens/Mes';
import { Semana } from './screens/Semana';
import { Mas } from './screens/Mas';
import { LegacyHome } from './screens/LegacyHome';
import { MetaDetalle } from './screens/MetaDetalle';
import { Hoy } from './screens/Hoy';
import { Recuento } from './screens/Recuento';
import { Recompensas } from './screens/Recompensas';
import { Ayuda } from './screens/Ayuda';
import { TourHost } from './ui/Tour';
import { Arranque } from './screens/Arranque';
import { Cierre } from './screens/Cierre';
import { Repaso } from './screens/Repaso';
import { RepasoAnio } from './screens/RepasoAnio';
import { FocusLayout } from './ui/FocusLayout';
import { ResolverProvider } from './ui/Resolver';
import { Login } from './screens/Login';
import { useAuthState } from './auth/session';

function Routing() {
  useApplyTheme();
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<LegacyHome />} />
        <Route path="hoy" element={<Hoy />} />
        <Route path="semana" element={<Semana />} />
        <Route path="mes" element={<Mes />} />
        <Route path="anio" element={<Anio />} />
        <Route path="mas" element={<Mas />} />
        <Route path="mas/:section" element={<Mas />} />
        <Route path="recuento" element={<Recuento />} />
        <Route path="recompensas" element={<Recompensas />} />
        <Route path="ayuda" element={<Ayuda />} />
        <Route path="yo" element={<Navigate to="/mas" replace />} />
        <Route path="repaso/anio" element={<RepasoAnio />} />
        <Route path="repaso/:kind" element={<Repaso />} />
        <Route path="meta/:id" element={<MetaDetalle />} />
        <Route path="*" element={<Navigate to="/hoy" replace />} />
      </Route>
      <Route element={<FocusLayout />}>
        <Route path="arranque" element={<Arranque />} />
        <Route path="cierre" element={<Cierre />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const auth = useAuthState();
  const usable = auth.phase === 'ready';
  useEffect(() => {
    if (!usable) return;
    (async () => {
      // Un invitado empieza con su rumbo vacío: sin las metas de ejemplo del administrador.
      await seedIfNeeded({ blank: auth.role === 'guest' });
      await migrateData();
      await syncGoalPoints();
      setReady(true);
    })();
  }, [usable, auth.role]);
  if (auth.phase === 'loading') return null;
  if (auth.phase === 'login' || auth.phase === 'offer-admin') return <Login />;
  if (!ready) return null;
  // HashRouter: funciona en GitHub Pages y sin conexión sin reglas de servidor.
  return (
    <HashRouter>
      <CelebrateProvider>
        <ResolverProvider>
          <Routing />
          <TourHost />
        </ResolverProvider>
      </CelebrateProvider>
    </HashRouter>
  );
}
