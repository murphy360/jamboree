import { DwellHotspotsPanel } from "./DwellHotspotsPanel";
import { CustomAreasPanel } from "./CustomAreasPanel";
import type { TileDetails } from "../hooks/useTileDetails";
import { DetailsFilters, DetailsHeader, DetailsMapSection, DetailsSummary } from "./tileDetailsSections";
import { useTileDetailsView } from "./useTileDetailsView";

type TileDetailsPageProps = {
  details: TileDetails | null;
  loading: boolean;
  onBack: () => void;
  onTrackerRemoved: () => void;
  baseUrl: string;
  tileUuid: string;
  onRefreshDetails: () => void;
  showGisLayers: boolean;
};

function DetailsFallback({ onBack, message }: { onBack: () => void; message: string }) {
  return (
    <section className="tile-details-panel">
      <button type="button" className="tile-details-back" onClick={onBack}>
        Back to live map
      </button>
      <p className="tile-list-empty">{message}</p>
    </section>
  );
}

function DetailsContent({
  details,
  loading,
  onBack,
  onTrackerRemoved,
  baseUrl,
  tileUuid,
  onRefreshDetails,
  showGisLayers,
}: TileDetailsPageProps & { details: TileDetails }) {
  const view = useTileDetailsView(details, baseUrl, tileUuid, onRefreshDetails, onTrackerRemoved);
  return (
    <section className="tile-details-panel">
      <DetailsHeader
        details={details}
        onBack={onBack}
        deletePending={view.deletePending}
        deleteError={view.deleteError}
        onDelete={() => {
          void view.handleDeleteTracker();
        }}
      />
      <DetailsSummary
        details={details}
        loading={loading}
        selectedPointCount={view.filteredItems.length}
        selectedDay={view.selectedDay}
        isDefaultWindow={view.isDefaultWindow}
      />
      <DetailsFilters view={view} />
      <DetailsMapSection
        selectedDay={view.selectedDay}
        history={view.filteredDetails.items}
        dwellClusters={view.filteredDetails.dwell_clusters}
        customAreas={view.mapOverlayAreas}
        selectedHotspot={view.selectedHotspot}
        showGisLayers={showGisLayers}
      />
      <div className="tile-details-grids">
        <section>
          <h3 className="tile-details-subtitle">Top dwell hotspots</h3>
          <DwellHotspotsPanel
            details={view.hotspotDetails}
            selectedHotspot={view.selectedHotspot}
            onSelectHotspot={view.setSelectedHotspot}
            onCreateArea={view.handleCreateArea}
          />
        </section>
      </div>
      <section>
        <h3 className="tile-details-subtitle">Custom areas</h3>
        <CustomAreasPanel
          areas={details.custom_areas}
          onRename={view.renameArea}
          onDelete={view.deleteArea}
          onDeleteMany={view.deleteAreas}
          onMergeAreas={view.mergeAreas}
          onUndoMerge={view.undoMerge}
          latestMergeUndo={view.latestMergeUndo}
        />
      </section>
    </section>
  );
}

export function TileDetailsPage({
  details,
  loading,
  onBack,
  onTrackerRemoved,
  baseUrl,
  tileUuid,
  onRefreshDetails,
  showGisLayers,
}: TileDetailsPageProps) {
  if (loading && !details) {
    return <DetailsFallback onBack={onBack} message="Loading detailed tile history..." />;
  }
  if (!details) {
    return <DetailsFallback onBack={onBack} message="No details are available for that tile yet." />;
  }
  return (
    <DetailsContent
      details={details}
      loading={loading}
      onBack={onBack}
      onTrackerRemoved={onTrackerRemoved}
      baseUrl={baseUrl}
      tileUuid={tileUuid}
      onRefreshDetails={onRefreshDetails}
      showGisLayers={showGisLayers}
    />
  );
}
