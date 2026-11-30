import { Navigate, useParams } from 'react-router-dom';
import { shopPanelPath, type ShopPanelSection } from './shopPanelRoute';

/** Old standalone-page URLs (/shops/:id/usage ...): now the Shops list with the shop panel open on that section. */
export function ShopPanelRedirect({ section }: { section: ShopPanelSection }) {
  const { shopId } = useParams<{ shopId: string }>();
  return <Navigate to={shopPanelPath(shopId ?? '', section)} replace />;
}
