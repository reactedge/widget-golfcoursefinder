import type { PreviewWidgetConfig } from "../config/Config.ts";
import { getDistanceOptions } from "../../domain/golf-course-search.service.ts";
import { BASE_RADIUS_MI } from "../../domain/golf-course.types.ts";
import { useTranslationState } from "../../state/Translation/useTranslationState.ts";

export function GolfCoursePreview({ config }: { config: PreviewWidgetConfig }) {
    const { t } = useTranslationState();

    return (
        <section className="golfCourseFinder" aria-label={t("Golf course finder")}>
            <h2 data-golf-course-title>{t(config.data.title)}</h2>
            <fieldset className="golfCourseSearchForm" disabled>
                <label className="golfCourseSearchForm__label">
                    <span>{t("UK postcode")}</span>
                    <input className="golfCourseSearchForm__input" placeholder={t("Enter postcode")} />
                </label>
                <label className="golfCourseSearchForm__label">
                    <span>{t("Search radius")}</span>
                    <select className="golfCourseSearchForm__select" defaultValue={BASE_RADIUS_MI[1]}>
                        {getDistanceOptions().map(({ value, label }) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                </label>
                <button type="button" className="golfCourseSearchForm__button">
                    {t("Find golf courses")}
                </button>
            </fieldset>
        </section>
    );
}
