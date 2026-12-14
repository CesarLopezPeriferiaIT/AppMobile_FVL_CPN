/**
 * DataTable of the DS: header row on a subtle background, hairline row
 * separators and horizontal scroll, so long clinical records stay readable
 * at large text sizes.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { ReactElement } from 'react';
import { ScrollView, View } from 'react-native';

import { makeStyles } from '../theme/theme-provider';
import { Text } from './text';

const useTableStyles = makeStyles((t) => ({
  table: {
    borderRadius: t.radius.md,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.color.border.subtle,
    backgroundColor: t.color.bg.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    borderBottomWidth: t.borderWidth.hairline,
    borderBottomColor: t.color.border.subtle,
  },
  head: { backgroundColor: t.color.bg.subtle },
  cell: {
    minWidth: t.size.viewport / 4,
    paddingHorizontal: t.space['2'],
    paddingVertical: t.space['3'],
  },
}));

export type DataTableColumn<R> = {
  readonly key: string;
  readonly title: string;
  readonly render: (row: R) => string;
};

export type DataTableProps<R> = {
  readonly columns: readonly DataTableColumn<R>[];
  readonly rows: readonly R[];
  readonly rowKey: (row: R) => string;
  readonly caption: string;
};

export const DataTable = <R,>({
  columns,
  rows,
  rowKey,
  caption,
}: DataTableProps<R>): ReactElement => {
  const styles = useTableStyles();
  return (
    <ScrollView horizontal accessibilityLabel={caption}>
      <View style={styles.table}>
        <View style={[styles.row, styles.head]} accessibilityRole="header">
          {columns.map((column) => (
            <View key={column.key} style={styles.cell}>
              <Text variant="captionStrong" tone="secondary">
                {column.title}
              </Text>
            </View>
          ))}
        </View>
        {rows.map((row) => (
          <View
            key={rowKey(row)}
            style={styles.row}
            accessible
            accessibilityLabel={columns.map((c) => `${c.title}: ${c.render(row)}`).join(', ')}
          >
            {columns.map((column) => (
              <View key={column.key} style={styles.cell}>
                <Text variant="small">{column.render(row)}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};
