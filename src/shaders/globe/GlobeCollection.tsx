import { EnergyOrb, type EnergyOrbProps } from "../energy-orb/EnergyOrb";

export type GlobeVariant = "energy-orb";

export type GlobeCollectionProps = EnergyOrbProps & {
  variant?: GlobeVariant;
};

export function GlobeCollection(props: GlobeCollectionProps) {
  const { variant: _variant, ...energyOrbProps } = props;
  return <EnergyOrb {...energyOrbProps} />;
}
