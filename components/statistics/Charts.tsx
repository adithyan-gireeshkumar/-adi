import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../context/ThemeContext';

export interface ChartDataPoint {
  label: string;
  value: number;
  color?: string;
}

export function SimpleBarChart({
  data,
  maxValue,
  unit = '',
  height = 170,
  barColor,
}: {
  data: ChartDataPoint[];
  maxValue?: number;
  unit?: string;
  height?: number;
  barColor?: string;
}) {
  const { colors } = useTheme();
  const width = 320;
  const paddingBottom = 26;
  const paddingTop = 16;
  const chartHeight = height - paddingBottom - paddingTop;

  const computedMax =
    maxValue ?? Math.max(1, ...data.map((d) => d.value));

  const barWidth = data.length > 0 ? Math.min(28, (width - 24) / data.length - 6) : 20;
  const step = data.length > 0 ? (width - 16) / data.length : 30;

  return (
    <View style={styles.chartWrapper}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Line
          x1={8}
          y1={paddingTop + chartHeight}
          x2={width - 8}
          y2={paddingTop + chartHeight}
          stroke={colors.border}
          strokeWidth={1}
        />
        {data.map((d, idx) => {
          const ratio = Math.min(1, Math.max(0, d.value / computedMax));
          const h = ratio * chartHeight;
          const x = 8 + idx * step + (step - barWidth) / 2;
          const y = paddingTop + chartHeight - h;
          const fill = d.color ?? barColor ?? colors.primary;

          return (
            <G key={`${d.label}-${idx}`}>
              <Rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(2, h)}
                rx={4}
                fill={fill}
              />
              {d.value > 0 && (
                <SvgText
                  x={x + barWidth / 2}
                  y={Math.max(10, y - 4)}
                  fontSize={9}
                  fill={colors.textSecondary}
                  textAnchor="middle"
                >
                  {d.value}
                  {unit}
                </SvgText>
              )}
              <SvgText
                x={x + barWidth / 2}
                y={height - 6}
                fontSize={9}
                fill={colors.textMuted}
                textAnchor="middle"
              >
                {d.label}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

export function SimpleLineChart({
  data,
  maxValue = 100,
  height = 170,
}: {
  data: ChartDataPoint[];
  maxValue?: number;
  height?: number;
}) {
  const { colors } = useTheme();
  const width = 320;
  const paddingX = 18;
  const paddingTop = 16;
  const paddingBottom = 26;
  const chartW = width - paddingX * 2;
  const chartH = height - paddingTop - paddingBottom;

  const points = data.map((d, i) => {
    const x =
      data.length > 1
        ? paddingX + (i / (data.length - 1)) * chartW
        : paddingX + chartW / 2;
    const ratio = Math.min(1, Math.max(0, d.value / maxValue));
    const y = paddingTop + chartH - ratio * chartH;
    return { x, y, ...d };
  });

  const polyPoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <View style={styles.chartWrapper}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Line
          x1={paddingX}
          y1={paddingTop + chartH}
          x2={width - paddingX}
          y2={paddingTop + chartH}
          stroke={colors.border}
          strokeWidth={1}
        />
        {points.length > 1 && (
          <Polyline
            fill="none"
            stroke={colors.primary}
            strokeWidth={2.5}
            points={polyPoints}
          />
        )}
        {points.map((p, idx) => (
          <G key={`${p.label}-${idx}`}>
            <Circle cx={p.x} cy={p.y} r={3.5} fill={colors.primary} />
            <SvgText
              x={p.x}
              y={height - 6}
              fontSize={9}
              fill={colors.textMuted}
              textAnchor="middle"
            >
              {p.label}
            </SvgText>
          </G>
        ))}
      </Svg>
    </View>
  );
}

export function SimpleDonutChart({
  data,
  size = 150,
}: {
  data: ChartDataPoint[];
  size?: number;
}) {
  const { colors } = useTheme();
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let cumulativePercent = 0;

  return (
    <View style={styles.donutContainer}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${center}, ${center}`}>
          {total === 0 ? (
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke={colors.border}
              strokeWidth={strokeWidth}
              fill="none"
            />
          ) : (
            data
              .filter((d) => d.value > 0)
              .map((d, i) => {
                const percent = d.value / total;
                const strokeDasharray = `${percent * circumference} ${circumference}`;
                const strokeDashoffset = -cumulativePercent * circumference;
                cumulativePercent += percent;

                return (
                  <Circle
                    key={`${d.label}-${i}`}
                    cx={center}
                    cy={center}
                    r={radius}
                    stroke={d.color ?? colors.primary}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    fill="none"
                  />
                );
              })
          )}
        </G>
        <SvgText
          x={center}
          y={center + 4}
          fontSize={16}
          fontWeight="bold"
          fill={colors.text}
          textAnchor="middle"
        >
          {total}
        </SvgText>
      </Svg>

      <View style={styles.legend}>
        {data.map((d) => (
          <View key={d.label} style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: d.color ?? colors.primary },
              ]}
            />
            <Text style={[styles.legendText, { color: colors.textSecondary }]}>
              {d.label}: {d.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chartWrapper: { alignItems: 'center', width: '100%' },
  donutContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 8,
  },
  legend: { gap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, fontWeight: '500' },
});
