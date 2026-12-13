// @3d-dice/dice-box ships no types; just the parts the dice tray uses
declare module "@3d-dice/dice-box" {
  export type DiceBoxGroup = { qty: number; sides: number; themeColor?: string };
  export type DiceBoxRoll = { groupId: number; rollId: number; sides: number; value: number };
  export default class DiceBox {
    constructor(config: Record<string, unknown>);
    canvas: HTMLCanvasElement;
    init(): Promise<DiceBox>;
    roll(notation: (DiceBoxGroup | string)[]): Promise<DiceBoxRoll[]>;
    clear(): DiceBox;
    resizeWorld(): void;
    updateConfig(config: Record<string, unknown>): Promise<DiceBox>;
  }
}
