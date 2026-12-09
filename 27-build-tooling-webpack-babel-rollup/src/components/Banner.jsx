// Imported via the "@components" alias from webpack.config.js resolve.alias
export function Banner() {
  // process.env.FEATURE_BANNER is replaced at BUILD time by DefinePlugin. With "off", the minifier
  // removes this whole branch from the production bundle: that's how feature flags cost nothing when off.
  if (process.env.FEATURE_BANNER !== "on") return null;
  return <p className="banner">Feature banner is ON for this build</p>;
}
