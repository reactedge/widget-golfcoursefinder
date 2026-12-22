import { readPreviewConfig } from "../config/Config.ts";
import { TranslationStateProvider } from "../../state/Translation/TranslationStateProvider.tsx";
import { GolfCoursePreview } from "./GolfCoursePreview.tsx";

export function WidgetView({ contract }: { readonly contract: unknown }) {
    const config = readPreviewConfig(contract);
    return (
        <TranslationStateProvider translations={config.translations}>
            <GolfCoursePreview config={config} />
        </TranslationStateProvider>
    );
}
