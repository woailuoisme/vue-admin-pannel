import type { DeepKeyOf, DeepValue } from '@/lib/path'
import { createAppColumnHelper } from '../features'
import type { TableColumnDef } from '../types'
import {
  booleanColumn,
  colorColumn,
  iconColumn,
  imageColumn,
  linkColumn,
  statusColumn,
  textColumn,
  type BooleanColumnOptions,
  type ColorColumnOptions,
  type IconColumnOptions,
  type ImageColumnOptions,
  type LinkColumnOptions,
  type StatusColumnOptions,
  type TextColumnOptions,
} from './display-columns'
import {
  dateTimeColumn,
  moneyColumn,
  numberColumn,
  progressColumn,
  ratingColumn,
  sparklineColumn,
  type DateTimeColumnOptions,
  type MoneyColumnOptions,
  type NumberColumnOptions,
  type ProgressColumnOptions,
  type RatingColumnOptions,
  type SparklineColumnOptions,
} from './domain-columns'
import {
  checkboxColumn,
  selectColumn,
  textInputColumn,
  toggleColumn,
  type EditableBooleanColumnOptions,
  type SelectColumnOptions,
  type TextInputColumnOptions,
} from './editable-columns'
import {
  actionsColumn,
  customColumn,
  indexColumn,
  selectionColumn,
  type ActionsColumnOptions,
  type CustomColumnOptions,
  type IndexColumnOptions,
  type SelectionColumnOptions,
} from './structural-columns'

export interface ColumnHelperKit<TData extends object> {
  raw: ReturnType<typeof createAppColumnHelper<TData>>
  selection: (options?: SelectionColumnOptions) => TableColumnDef<TData>
  index: (options?: IndexColumnOptions) => TableColumnDef<TData>
  actions: (options: ActionsColumnOptions<TData>) => TableColumnDef<TData>
  custom: <TValue = unknown>(keyOrId: string, options: CustomColumnOptions<TData, TValue>) => TableColumnDef<TData>
  text: {
    <TKey extends DeepKeyOf<TData>>(
      key: TKey,
      options?: TextColumnOptions<TData, DeepValue<TData, TKey>>,
    ): TableColumnDef<TData>
    <TValue = unknown>(
      id: string,
      options?: TextColumnOptions<TData, TValue> & { accessor: (row: TData) => TValue },
    ): TableColumnDef<TData>
  }
  status: {
    <TKey extends DeepKeyOf<TData>>(
      key: TKey,
      options: StatusColumnOptions<TData, Extract<DeepValue<TData, TKey>, string>>,
    ): TableColumnDef<TData>
    <TValue extends string = string>(
      id: string,
      options: StatusColumnOptions<TData, TValue> & { accessor: (row: TData) => TValue },
    ): TableColumnDef<TData>
  }
  boolean: <TValue = boolean>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: BooleanColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  link: <TValue = string | null>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: LinkColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  icon: <TValue = unknown>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: IconColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  image: (keyOrId: DeepKeyOf<TData> | (string & {}), options?: ImageColumnOptions<TData>) => TableColumnDef<TData>
  color: <TValue = unknown>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: ColorColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  dateTime: (keyOrId: DeepKeyOf<TData> | (string & {}), options?: DateTimeColumnOptions<TData>) => TableColumnDef<TData>
  number: <TValue = number>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: NumberColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  money: <TValue = number>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: MoneyColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  progress: <TValue = number>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: ProgressColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  rating: <TValue = number>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: RatingColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  sparkline: <TValue = readonly number[]>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: SparklineColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  toggle: <TValue = boolean>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: EditableBooleanColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  checkbox: <TValue = boolean>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: EditableBooleanColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  select: <TValue = string>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options: SelectColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
  textInput: <TValue = string | number>(
    keyOrId: DeepKeyOf<TData> | (string & {}),
    options?: TextInputColumnOptions<TData, TValue>,
  ) => TableColumnDef<TData>
}

function createColumnKit<TData extends object = Record<string, unknown>>(): ColumnHelperKit<TData> {
  return {
    raw: createAppColumnHelper<TData>(),
    selection: (options) => selectionColumn<TData>(options),
    index: (options) => indexColumn<TData>(options),
    actions: (options) => actionsColumn<TData>(options),
    custom: (keyOrId, options) => customColumn<TData, any>(keyOrId, options),
    text: (keyOrId: string, options?: TextColumnOptions<TData, any>) => textColumn<TData, any>(keyOrId, options),
    status: (keyOrId: string, options: StatusColumnOptions<TData, any>) => statusColumn<TData, any>(keyOrId, options),
    boolean: (keyOrId, options) => booleanColumn<TData, any>(String(keyOrId), options),
    link: (keyOrId, options) => linkColumn<TData, any>(String(keyOrId), options),
    icon: (keyOrId, options) => iconColumn<TData, any>(String(keyOrId), options),
    image: (keyOrId, options) => imageColumn<TData>(String(keyOrId), options),
    color: (keyOrId, options) => colorColumn<TData, any>(String(keyOrId), options),
    dateTime: (keyOrId, options) => dateTimeColumn<TData>(String(keyOrId), options),
    number: (keyOrId, options) => numberColumn<TData, any>(String(keyOrId), options),
    money: (keyOrId, options) => moneyColumn<TData, any>(String(keyOrId), options),
    progress: (keyOrId, options) => progressColumn<TData, any>(String(keyOrId), options),
    rating: (keyOrId, options) => ratingColumn<TData, any>(String(keyOrId), options),
    sparkline: (keyOrId, options) => sparklineColumn<TData, any>(String(keyOrId), options),
    toggle: (keyOrId, options) => toggleColumn<TData, any>(String(keyOrId), options),
    checkbox: (keyOrId, options) => checkboxColumn<TData, any>(String(keyOrId), options),
    select: (keyOrId, options) => selectColumn<TData, any>(String(keyOrId), options),
    textInput: (keyOrId, options) => textInputColumn<TData, any>(String(keyOrId), options),
  }
}

/**
 * 现代 Vue 3.5 函数式列定义入口：集中绑定行数据类型 `TData`，直接输出标准 TanStack `ColumnDef[]`。
 */
export function defineColumns<TData extends object = Record<string, unknown>>(
  factory: (col: ColumnHelperKit<TData>) => readonly TableColumnDef<TData>[],
): TableColumnDef<TData>[] {
  return [...factory(createColumnKit<TData>())]
}
