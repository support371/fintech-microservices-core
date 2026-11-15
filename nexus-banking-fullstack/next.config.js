const { PHASE_PRODUCTION_BUILD } = require("next/constants");

/** @type {(phase: string) => import('next').NextConfig} */
module.exports = (phase) => {
  if (phase === PHASE_PRODUCTION_BUILD) {
    process.env.NEXT_PHASE = "phase-production-build";
  }

  return {
    typedRoutes: true,
  };
};
