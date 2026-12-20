import { renderToString } from "react-dom/server";
import { WidgetComponent } from "./WidgetComponent.tsx";

export function renderHtml(
    contract: unknown,
    runtime?: unknown,
): string {
    return renderToString(<WidgetComponent contract={contract} runtime={runtime} />);
}

export { buildBootstrap, loadRuntime } from "./bootstrap.ts";
