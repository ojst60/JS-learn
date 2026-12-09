import PropTypes from "prop-types";

// §4 A function component: props in, JSX out. Pure: same props → same output.
export function Greeting({ name, excited = false, children }) {
  return (
    <p className="greeting">
      Hello, {name}{excited ? "!" : "."}
      {children && <span className="extra"> {children}</span>}
    </p>
  );
}

// PropTypes: runtime checks in development builds only. You will read these in
// hundreds of files; in TypeScript projects an interface replaces them (see src/typed/).
Greeting.propTypes = {
  name: PropTypes.string.isRequired,
  excited: PropTypes.bool,
  children: PropTypes.node,
};
