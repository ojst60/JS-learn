// §25 Syntax Node's type stripping cannot erase. Checked by index.js with --erasableSyntaxOnly.
enum Status { Active, Archived }                                   // EXPECT TS1294
namespace Legacy { export const x = 1; }                           // EXPECT TS1294
class Account { constructor(private readonly id: string) {} }      // EXPECT TS1294
export { Status, Legacy, Account };
