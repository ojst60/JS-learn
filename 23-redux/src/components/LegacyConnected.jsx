import { connect } from "react-redux";
import { selectTodoStats } from "../plain/todos.js";
import { addTodo } from "../plain/todos.js";

// §7 The connect() higher-order component: the pre-hooks API, still in 96 of your files.
// mapStateToProps picks state into props; mapDispatchToProps (object shorthand) binds action creators.
function StatsBar({ total, left, ownLabel, addTodo }) {
  return (
    <div className="legacy">
      <span>{ownLabel}: {left} of {total} open</span>{" "}
      <button onClick={() => addTodo("from connect()")}>add via connect</button>
    </div>
  );
}

const mapStateToProps = (state, ownProps) => {
  const stats = selectTodoStats(state);
  return { total: stats.total, left: stats.left, ownLabel: ownProps.label ?? "Todos" };
};

const mapDispatchToProps = { addTodo };          // object shorthand: each creator is wrapped in dispatch

export const LegacyStatsBar = connect(mapStateToProps, mapDispatchToProps)(StatsBar);
