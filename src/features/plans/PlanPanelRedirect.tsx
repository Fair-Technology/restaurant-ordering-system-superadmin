import { Navigate, useParams } from 'react-router-dom';
import { planPanelPath, type PlanPanelSection } from './planPanelRoute';

/** Old standalone-page URLs (/plans/:id, /plans/:id/pricing): now the Plans list with the plan panel open on that section. */
export function PlanPanelRedirect({ section }: { section: PlanPanelSection }) {
  const { planId } = useParams<{ planId: string }>();
  return <Navigate to={planPanelPath(planId ?? '', section)} replace />;
}
