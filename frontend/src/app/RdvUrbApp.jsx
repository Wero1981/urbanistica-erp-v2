import RdvUrbAppProvider from "./providers/RdvUrbAppProvider.jsx";
import RdvUrbAppRouter from "./routes/RdvUrbAppRouter.jsx";
export default function RdvUrbApp() {
  return <RdvUrbAppProvider><RdvUrbAppRouter /></RdvUrbAppProvider>;
}
