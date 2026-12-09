import React from 'react';
import { getAccessoryDef, getOutfitDef, getToolDef } from '../game/crafting';
import { AccessoryId, OutfitId, ResourceId, ToolId, WeaponId } from '../game/types';
import { getWeaponDef } from '../game/weapons';

export type PixelIconSpec =
  | { kind: 'resource'; id: ResourceId }
  | { kind: 'outfit'; id: OutfitId }
  | { kind: 'tool'; id: ToolId }
  | { kind: 'accessory'; id: AccessoryId }
  | { kind: 'weapon'; id: WeaponId };

interface PixelItemIconProps {
  spec: PixelIconSpec;
  size?: number;
  className?: string;
}

export const PixelItemIcon: React.FC<PixelItemIconProps> = ({
  spec,
  size = 32,
  className = '',
}) => {
  const renderPixels = () => {
    if (spec.kind === 'resource') {
      switch (spec.id) {
        case 'carbon':
          return (
            <>
              <rect x="4" y="10" width="8" height="4" fill="#14532D" />
              <rect x="3" y="7" width="10" height="5" fill="#16A34A" />
              <rect x="5" y="4" width="6" height="6" fill="#22C55E" />
              <rect x="6" y="2" width="3" height="3" fill="#4ADE80" />
              <rect x="7" y="4" width="2" height="2" fill="#BBF7D0" />
              <rect x="4" y="8" width="2" height="2" fill="#86EFAC" />
            </>
          );
        case 'iron':
          return (
            <>
              <rect x="3" y="9" width="10" height="5" fill="#334155" />
              <rect x="2" y="6" width="12" height="5" fill="#64748B" />
              <rect x="4" y="4" width="8" height="4" fill="#94A3B8" />
              <rect x="5" y="3" width="5" height="2" fill="#CBD5E1" />
              <rect x="6" y="5" width="3" height="2" fill="#F1F5F9" />
              <rect x="10" y="8" width="2" height="2" fill="#CBD5E1" />
            </>
          );
        case 'silicon':
          return (
            <>
              <rect x="6" y="2" width="4" height="12" fill="#B45309" />
              <rect x="4" y="5" width="8" height="7" fill="#D97706" />
              <rect x="5" y="4" width="6" height="8" fill="#F59E0B" />
              <rect x="6" y="3" width="3" height="6" fill="#FCD34D" />
              <rect x="7" y="4" width="1" height="3" fill="#FEF3C7" />
              <rect x="10" y="8" width="2" height="3" fill="#FBBF24" />
            </>
          );
        case 'ether':
          return (
            <>
              <rect x="5" y="2" width="6" height="2" fill="#94A3B8" />
              <rect x="6" y="4" width="4" height="2" fill="#CBD5E1" />
              <rect x="4" y="6" width="8" height="8" fill="#0284C7" />
              <rect x="5" y="7" width="6" height="6" fill="#38BDF8" />
              <rect x="6" y="8" width="4" height="4" fill="#7DD3FC" />
              <rect x="6" y="8" width="2" height="2" fill="#E0F2FE" />
            </>
          );
        case 'thrusterFuel':
          return (
            <>
              <rect x="5" y="2" width="6" height="2" fill="#CBD5E1" />
              <rect x="4" y="4" width="8" height="10" fill="#9A3412" />
              <rect x="5" y="5" width="6" height="8" fill="#EA580C" />
              <rect x="5" y="7" width="6" height="3" fill="#FACC15" />
              <rect x="6" y="5" width="2" height="7" fill="#FB923C" />
              <rect x="6" y="8" width="2" height="1" fill="#FEF08A" />
            </>
          );
        case 'warpFuel':
          return (
            <>
              <rect x="4" y="2" width="8" height="2" fill="#64748B" />
              <rect x="4" y="12" width="8" height="2" fill="#64748B" />
              <rect x="3" y="4" width="10" height="8" fill="#831843" />
              <rect x="4" y="5" width="8" height="6" fill="#EC4899" />
              <rect x="6" y="5" width="4" height="6" fill="#F472B6" />
              <rect x="7" y="6" width="2" height="4" fill="#FDF2F8" />
              <rect x="3" y="7" width="1" height="2" fill="#38BDF8" />
              <rect x="12" y="7" width="1" height="2" fill="#38BDF8" />
            </>
          );
        case 'ancientCore':
          return (
            <>
              <rect x="5" y="2" width="6" height="12" fill="#581C87" />
              <rect x="2" y="5" width="12" height="6" fill="#581C87" />
              <rect x="4" y="4" width="8" height="8" fill="#9333EA" />
              <rect x="5" y="5" width="6" height="6" fill="#C084FC" />
              <rect x="6" y="6" width="4" height="4" fill="#FDE047" />
              <rect x="7" y="7" width="2" height="2" fill="#FFFFFF" />
              <rect x="7" y="2" width="2" height="2" fill="#FACC15" />
              <rect x="7" y="12" width="2" height="2" fill="#FACC15" />
            </>
          );
        case 'refinedAlloy':
          return (
            <>
              <rect x="2" y="9" width="12" height="4" fill="#475569" />
              <rect x="3" y="6" width="10" height="5" fill="#94A3B8" />
              <rect x="4" y="5" width="8" height="3" fill="#CBD5E1" />
              <rect x="5" y="6" width="5" height="2" fill="#F8FAFC" />
              <rect x="3" y="10" width="10" height="1" fill="#64748B" />
            </>
          );
        case 'synthFiber':
          return (
            <>
              <rect x="4" y="3" width="8" height="2" fill="#64748B" />
              <rect x="4" y="11" width="8" height="2" fill="#64748B" />
              <rect x="5" y="5" width="6" height="6" fill="#059669" />
              <rect x="6" y="5" width="4" height="6" fill="#34D399" />
              <rect x="5" y="6" width="6" height="1" fill="#A7F3D0" />
              <rect x="5" y="9" width="6" height="1" fill="#A7F3D0" />
            </>
          );
        case 'precisionCircuit':
          return (
            <>
              <rect x="3" y="3" width="10" height="10" fill="#14532D" />
              <rect x="4" y="4" width="8" height="8" fill="#166534" />
              <rect x="6" y="6" width="4" height="4" fill="#0F172A" />
              <rect x="7" y="7" width="2" height="2" fill="#FACC15" />
              <rect x="4" y="5" width="2" height="1" fill="#FDE047" />
              <rect x="10" y="5" width="2" height="1" fill="#FDE047" />
              <rect x="4" y="10" width="2" height="1" fill="#FDE047" />
              <rect x="10" y="10" width="2" height="1" fill="#FDE047" />
              <rect x="7" y="2" width="2" height="2" fill="#CBD5E1" />
              <rect x="7" y="12" width="2" height="2" fill="#CBD5E1" />
            </>
          );
        case 'armorWeave':
          return (
            <>
              <rect x="3" y="2" width="10" height="12" fill="#1E3A8A" />
              <rect x="4" y="3" width="8" height="10" fill="#2563EB" />
              <rect x="5" y="4" width="6" height="8" fill="#60A5FA" />
              <rect x="5" y="6" width="6" height="1" fill="#1D4ED8" />
              <rect x="5" y="9" width="6" height="1" fill="#1D4ED8" />
              <rect x="7" y="4" width="2" height="8" fill="#93C5FD" />
            </>
          );
        case 'resonantCrystal':
          return (
            <>
              <rect x="7" y="1" width="2" height="14" fill="#86198F" />
              <rect x="5" y="3" width="6" height="10" fill="#C026D3" />
              <rect x="3" y="6" width="10" height="5" fill="#D946EF" />
              <rect x="6" y="4" width="4" height="8" fill="#E879F9" />
              <rect x="7" y="5" width="2" height="5" fill="#FAE8FF" />
            </>
          );
      }
    }

    if (spec.kind === 'outfit') {
      const def = getOutfitDef(spec.id);
      return (
        <>
          {/* Helmet + Visor */}
          <rect x="5" y="1" width="6" height="5" fill={def.suitShade} />
          <rect x="6" y="2" width="4" height="3" fill={def.suitBright} />
          <rect x="6" y="3" width="4" height="2" fill={def.visor} />
          {/* Torso armor */}
          <rect x="3" y="6" width="10" height="7" fill={def.suitShade} />
          <rect x="4" y="6" width="8" height="6" fill={def.suitMain} />
          <rect x="5" y="7" width="6" height="3" fill={def.accent} />
          <rect x="6" y="8" width="4" height="1" fill={def.accentHi} />
          {/* Legs */}
          <rect x="4" y="12" width="3" height="3" fill={def.suitShade} />
          <rect x="9" y="12" width="3" height="3" fill={def.suitShade} />
        </>
      );
    }

    if (spec.kind === 'tool') {
      const def = getToolDef(spec.id);
      return (
        <>
          {/* Handle diagonal */}
          <rect x="3" y="11" width="3" height="3" fill="#475569" />
          <rect x="5" y="9" width="3" height="3" fill="#64748B" />
          <rect x="7" y="7" width="3" height="3" fill="#94A3B8" />
          {/* Pick / Drill head */}
          <rect x="6" y="3" width="6" height="3" fill={def.accentColor} />
          <rect x="9" y="5" width="4" height="5" fill={def.accentColor} />
          <rect x="8" y="4" width="3" height="2" fill="#F8FAFC" />
          <rect x="11" y="8" width="2" height="3" fill="#E2E8F0" />
        </>
      );
    }

    if (spec.kind === 'accessory') {
      const def = getAccessoryDef(spec.id);
      if (spec.id === 'pack_tactical' || spec.id === 'pack_quantum') {
        return (
          <>
            <rect x="4" y="3" width="8" height="11" fill="#1E293B" />
            <rect x="5" y="4" width="6" height="9" fill={def.accentColor} />
            <rect x="6" y="2" width="4" height="2" fill="#94A3B8" />
            <rect x="5" y="8" width="6" height="2" fill="#0F172A" />
            <rect x="7" y="8" width="2" height="2" fill="#F8FAFC" />
          </>
        );
      }
      if (spec.id === 'boots_grav') {
        return (
          <>
            <rect x="4" y="3" width="5" height="8" fill="#334155" />
            <rect x="5" y="4" width="3" height="6" fill={def.accentColor} />
            <rect x="4" y="10" width="9" height="4" fill="#1E293B" />
            <rect x="5" y="11" width="7" height="2" fill={def.accentColor} />
            <rect x="2" y="6" width="2" height="2" fill="#E0F2FE" />
          </>
        );
      }
      if (spec.id === 'visor_omni') {
        return (
          <>
            <rect x="2" y="5" width="12" height="6" fill="#1E293B" />
            <rect x="3" y="6" width="10" height="4" fill={def.accentColor} />
            <rect x="4" y="7" width="4" height="2" fill="#E0F2FE" />
            <rect x="10" y="7" width="2" height="1" fill="#FACC15" />
          </>
        );
      }
      if (spec.id === 'magnet_coil') {
        return (
          <>
            <rect x="3" y="3" width="3" height="9" fill={def.accentColor} />
            <rect x="10" y="3" width="3" height="9" fill={def.accentColor} />
            <rect x="4" y="10" width="8" height="3" fill={def.accentColor} />
            <rect x="3" y="3" width="3" height="3" fill="#E2E8F0" />
            <rect x="10" y="3" width="3" height="3" fill="#E2E8F0" />
          </>
        );
      }
      // core_aegis
      return (
        <>
          <rect x="4" y="2" width="8" height="10" fill="#064E3B" />
          <rect x="5" y="3" width="6" height="9" fill={def.accentColor} />
          <rect x="6" y="11" width="4" height="3" fill={def.accentColor} />
          <rect x="7" y="5" width="2" height="5" fill="#ECFDF5" />
          <rect x="6" y="6" width="4" height="2" fill="#ECFDF5" />
        </>
      );
    }

    // Weapon
    const wDef = getWeaponDef(spec.id);
    return (
      <>
        <rect x="2" y="6" width="11" height="4" fill="#334155" />
        <rect x="3" y="7" width="9" height="2" fill="#94A3B8" />
        <rect x="11" y="6" width="3" height="3" fill={wDef.color} />
        <rect x="6" y="5" width="5" height="2" fill={wDef.color} />
        <rect x="4" y="10" width="3" height="4" fill="#475569" />
        <rect x="7" y="7" width="3" height="1" fill="#F8FAFC" />
      </>
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {renderPixels()}
    </svg>
  );
};
