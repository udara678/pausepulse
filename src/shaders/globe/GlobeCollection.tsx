import { lazy, memo, Suspense } from "react";
import type { EnergyOrbProps } from "../energy-orb/EnergyOrb";

export type GlobeVariant = "energy-orb";

export type GlobeCollectionProps = EnergyOrbProps & {
  variant?: GlobeVariant;
};

const EnergyOrbVariant = lazy(() =>
  import("../energy-orb/EnergyOrb").then((module) => ({ default: module.EnergyOrb })),
);

export const GlobeCollection = memo(function GlobeCollection(props: GlobeCollectionProps) {
  const { variant: _variant, ...energyOrbProps } = props;
  return (
    <Suspense fallback={<div className="threeui-background energy-orb" style={{ background: "#05030e" }} />}>
      <EnergyOrbVariant {...energyOrbProps} />
    </Suspense>
  );
});
