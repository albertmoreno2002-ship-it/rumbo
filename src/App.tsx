import { useEffect, useState } from 'react';
import { HashRouter, Route, Routes, Navigate } from 'react-router-dom';
import { seedIfNeeded } from './db/seed';
import { syncGoalPoints } from './db/repo';
import { useApplyTheme } from './lib/theme';
import { CelebrateProvider } from './ui/Celebrate';
import { Shell } from './ui/Shell';
import { Metas } from './screens/Metas';
import { MetaDetalle } from './screens/MetaDetalle';
import { Hoy } from './screens/Hoy';
import { Yo } from './screens/Yo';
import { Recuento } from './screens/Recuento';
import { ResolverProvider } from './ui/Resolver';

function Routing() {
  useApplyTheme();
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Metas />} />
        <Route path="hoy" element={<Hoy />} />
        <Route path="recuento" element={<Recuento />} />
        <Route path="yo" element={<Yo />} />
        <Route path="meta/:id" element={<MetaDetalle />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    (async () => {
      await seedIfNeeded();
      await syncGoalPoints();
      setReady(true);
    })();
  }, []);
  if (!ready) return null;
  // HashRouter: funciona en GitHub Pages y sin conexión sin reglas de servidor.
  return (
    <HashRouter>
      <CelebrateProvider>
        <ResolverProvider>
          <Routing />
        </ResolverProvider>
      </CelebrateProvider>
    </HashRouter>
  );
}
