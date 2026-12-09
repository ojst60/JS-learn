// §4 Webpack 5. Modelled on env-specific production configs (production/test/local, contenthash,
// MiniCssExtract, HtmlWebpackPlugin, DefinePlugin, bundle analyzer).
import path from "node:path";
import { fileURLToPath } from "node:url";
import webpack from "webpack";
import HtmlWebpackPlugin from "html-webpack-plugin";
import MiniCssExtractPlugin from "mini-css-extract-plugin";
import analyzer from "webpack-bundle-analyzer";

const here = path.dirname(fileURLToPath(import.meta.url));
const { BundleAnalyzerPlugin } = analyzer;

export default (env = {}, argv = {}) => {
  const mode = argv.mode ?? "development";
  const isProd = mode === "production";

  return {
    mode,                                                  // sets process.env.NODE_ENV and sensible defaults (minify in production)
    entry: { app: "./src/index.jsx" },                     // one entry → one main chunk (+ split chunks)
    output: {
      path: path.join(here, "dist", mode),
      filename: isProd ? "[name].[contenthash:8].js" : "[name].js",   // hash = long-term caching: new content → new URL
      chunkFilename: isProd ? "chunks/[name].[contenthash:8].js" : "chunks/[name].js",
      assetModuleFilename: "assets/[name].[contenthash:8][ext]",
      publicPath: env.cdn ? "https://cdn.example.com/assets/" : "/",    // where the browser fetches chunks from (in production: your CDN's /assets/ path)
      clean: true,                                          // empty the output folder first
    },
    devtool: isProd ? "source-map" : "eval-cheap-module-source-map",   // separate .map files in prod (upload to APM, don't serve publicly)
    resolve: {
      extensions: [".js", ".jsx"],                          // allow import "./x" without extension
      alias: { "@components": path.join(here, "src/components") },      // keep in sync with Babel/Jest/tsconfig aliases
    },
    module: {
      rules: [
        {
          test: /\.jsx?$/,
          exclude: /node_modules/,
          use: { loader: "babel-loader", options: { cacheDirectory: true } },   // reads babel.config.cjs
        },
        {
          test: /\.css$/,
          use: [isProd ? MiniCssExtractPlugin.loader : "style-loader", "css-loader"],   // dev: inject <style>; prod: real .css file
        },
        { test: /\.(png|svg|jpg|woff2?)$/, type: "asset" },  // small → inline data URL, large → emitted file
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({ template: "./src/index.html", title: `Build demo (${mode})` }),   // injects the hashed script/link tags
      new webpack.DefinePlugin({                            // compile-time constants: replaced textually, dead branches removed
        __BUILD_ID__: JSON.stringify(env.buildId ?? "local"),
        "process.env.FEATURE_BANNER": JSON.stringify(env.banner ? "on" : "off"),
      }),
      ...(isProd ? [new MiniCssExtractPlugin({ filename: "[name].[contenthash:8].css" })] : []),
      ...(env.analyze ? [new BundleAnalyzerPlugin({ analyzerMode: "static", openAnalyzer: false, reportFilename: "report.html" })] : []),
    ],
    optimization: {
      runtimeChunk: "single",                               // webpack's bootstrap in its own tiny file so vendor hashes stay stable
      splitChunks: {
        chunks: "all",
        cacheGroups: {
          vendors: { test: /[\\/]node_modules[\\/]/, name: "vendors", priority: -10 },   // third-party code changes rarely → separate, cacheable
        },
      },
    },
    performance: { hints: isProd ? "warning" : false, maxAssetSize: 300_000, maxEntrypointSize: 400_000 },   // budgets
    stats: "errors-warnings",
  };
};
