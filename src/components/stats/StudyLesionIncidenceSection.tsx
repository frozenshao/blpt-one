import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';
import {
  FlaskConical,
  Filter,
  TrendingUp,
  ChevronDown,
  Check
} from 'lucide-react';
import {
  BACKGROUND_LESION_OPTIONS,
  BackgroundLesionName,
  STUDY_DOSE_GROUPS,
  STUDY_LESION_INCIDENCE_DATA,
  STUDY_NAMES,
  StudyDoseGroup,
  StudyName
} from '../../data/toxicologyStatsData';

interface StudyLesionIncidenceSectionProps {
  timeRange?: 'all' | '1year' | '3years' | '5years' | 'custom';
}

const DOSE_BAR_COLORS: Record<StudyDoseGroup, string> = {
  '低剂量组': '#38bdf8',
  '中剂量组': '#2563eb',
  '高剂量组': '#1e3a8a',
};

interface LesionBreakdownItem {
  lesionName: BackgroundLesionName;
  affected: number;
  total: number;
  rate: number;
}

interface DoseChartSummary {
  rate: number;
  affected: number;
  total: number;
  breakdown: LesionBreakdownItem[];
}

export const StudyLesionIncidenceSection: React.FC<StudyLesionIncidenceSectionProps> = ({
  timeRange = 'all'
}) => {
  const [selectedStudies, setSelectedStudies] = useState<StudyName[]>([...STUDY_NAMES]);
  const [isStudyDropdownOpen, setIsStudyDropdownOpen] = useState<boolean>(false);
  const [selectedLesions, setSelectedLesions] = useState<BackgroundLesionName[]>([...BACKGROUND_LESION_OPTIONS]);
  const [isLesionDropdownOpen, setIsLesionDropdownOpen] = useState<boolean>(false);
  const [hoveredDoseGroup, setHoveredDoseGroup] = useState<StudyDoseGroup | null>(null);

  const studyDropdownRef = useRef<HTMLDivElement | null>(null);
  const lesionDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (studyDropdownRef.current && !studyDropdownRef.current.contains(e.target as Node)) {
        setIsStudyDropdownOpen(false);
      }
      if (lesionDropdownRef.current && !lesionDropdownRef.current.contains(e.target as Node)) {
        setIsLesionDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isAllStudiesSelected = selectedStudies.length === STUDY_NAMES.length;
  const isAllLesionsSelected = selectedLesions.length === BACKGROUND_LESION_OPTIONS.length;

  const handleToggleStudy = (study: StudyName | '全部') => {
    if (study === '全部') {
      setSelectedStudies(isAllStudiesSelected ? [] : [...STUDY_NAMES]);
      return;
    }
    if (selectedStudies.includes(study)) {
      setSelectedStudies(selectedStudies.filter(s => s !== study));
    } else {
      setSelectedStudies(STUDY_NAMES.filter(s => s === study || selectedStudies.includes(s)));
    }
  };

  const handleToggleLesion = (lesion: BackgroundLesionName | '全部') => {
    if (lesion === '全部') {
      setSelectedLesions(isAllLesionsSelected ? [] : [...BACKGROUND_LESION_OPTIONS]);
      return;
    }
    if (selectedLesions.includes(lesion)) {
      setSelectedLesions(selectedLesions.filter(l => l !== lesion));
    } else {
      setSelectedLesions(
        BACKGROUND_LESION_OPTIONS.filter(l => l === lesion || selectedLesions.includes(l))
      );
    }
  };

  const studyBadgeText = useMemo(() => {
    if (isAllStudiesSelected) return '全部';
    if (selectedStudies.length === 0) return '请选择';
    if (selectedStudies.length === 1) return selectedStudies[0];
    return selectedStudies.join('、');
  }, [isAllStudiesSelected, selectedStudies]);

  const lesionBadgeText = useMemo(() => {
    if (isAllLesionsSelected) return '全部';
    if (selectedLesions.length === 0) return '请选择';
    if (selectedLesions.length === 1) return selectedLesions[0];
    return `已选 ${selectedLesions.length} 项`;
  }, [isAllLesionsSelected, selectedLesions]);

  // Scale dataset cleanly with timeRange
  const currentDataset = useMemo(() => {
    const ratio =
      timeRange === '1year'
        ? 0.25
        : timeRange === '3years'
        ? 0.6
        : timeRange === '5years'
        ? 0.85
        : 1;
    if (ratio === 1) return STUDY_LESION_INCIDENCE_DATA;
    return STUDY_LESION_INCIDENCE_DATA.map(item => {
      const scaledTotal = Math.max(10, Math.round(item.totalAnimals * ratio));
      const scaledCounts = {} as Record<BackgroundLesionName, number>;
      BACKGROUND_LESION_OPTIONS.forEach(lesion => {
        const orig = item.lesionCounts[lesion];
        scaledCounts[lesion] = orig === 0 ? 0 : Math.max(1, Math.round(orig * ratio));
      });
      return {
        ...item,
        totalAnimals: scaledTotal,
        lesionCounts: scaledCounts,
      };
    });
  }, [timeRange]);

  const chartData = useMemo(() => {
    if (selectedStudies.length === 0 || selectedLesions.length === 0) return [];
    return selectedStudies.map(studyName => {
      const row: Record<string, any> = {
        studyName,
        detailsByGroup: {} as Record<StudyDoseGroup, DoseChartSummary>,
      };

      STUDY_DOSE_GROUPS.forEach(group => {
        const record = currentDataset.find(
          d => d.studyName === studyName && d.doseGroup === group
        );
        const total = record?.totalAnimals || 40;
        const breakdown: LesionBreakdownItem[] = selectedLesions.map(lesionName => {
          const affected = record ? record.lesionCounts[lesionName] : 0;
          return {
            lesionName,
            affected,
            total,
            rate: Number(((affected / total) * 100).toFixed(1)),
          };
        });
        const totalAffected = breakdown.reduce((sum, b) => sum + b.affected, 0);
        const overallRate = Number(Math.min(100, (totalAffected / total) * 100).toFixed(1));

        row[group] = overallRate;
        row.detailsByGroup[group] = {
          rate: overallRate,
          affected: totalAffected,
          total,
          breakdown,
        };
      });

      return row;
    });
  }, [currentDataset, selectedStudies, selectedLesions]);

  // Flattened table rows matching chart content (试验名称 × 剂量组)
  const tableRows = useMemo(() => {
    if (selectedStudies.length === 0 || selectedLesions.length === 0) return [];
    const rows: Array<{
      id: string;
      studyName: StudyName;
      doseGroup: StudyDoseGroup;
      summary: DoseChartSummary;
    }> = [];

    chartData.forEach(item => {
      STUDY_DOSE_GROUPS.forEach(group => {
        rows.push({
          id: `${item.studyName}-${group}`,
          studyName: item.studyName,
          doseGroup: group,
          summary: item.detailsByGroup[group],
        });
      });
    });

    return rows;
  }, [chartData, selectedStudies, selectedLesions]);

  const renderCustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || payload.length === 0) return null;
    const rowData = payload[0]?.payload;
    if (!rowData) return null;

    const groupsToShow: StudyDoseGroup[] = hoveredDoseGroup
      ? [hoveredDoseGroup]
      : [...STUDY_DOSE_GROUPS];

    return (
      <div className="bg-white border border-[#bcd7ee] rounded-xl shadow-lg p-3 text-xs text-[#102a48] min-w-[230px] max-w-[300px] space-y-2.5">
        <div className="font-bold text-[#102a48] border-b border-slate-100 pb-1.5 flex items-center justify-between">
          <span>试验名称：{label}</span>
          {hoveredDoseGroup && (
            <span className="text-[11px] font-semibold text-[#18446b]">
              {hoveredDoseGroup}
            </span>
          )}
        </div>

        <div className="space-y-2">
          {groupsToShow.map(group => {
            const summary: DoseChartSummary | undefined = rowData.detailsByGroup?.[group];
            if (!summary) return null;
            return (
              <div key={group} className="space-y-1">
                <div className="flex items-center justify-between font-semibold">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-xs inline-block"
                      style={{ backgroundColor: DOSE_BAR_COLORS[group] }}
                    />
                    <span>{group}</span>
                  </span>
                  <span className="font-mono text-[#0e3b66]">
                    {summary.rate}% ({summary.affected}/{summary.total})
                  </span>
                </div>
                <div className="pl-4 space-y-0.5 border-l-2 border-slate-100">
                  {summary.breakdown.map(b => (
                    <div
                      key={b.lesionName}
                      className="flex items-center justify-between text-[11px] text-slate-600 gap-3"
                    >
                      <span className="truncate">{b.lesionName}</span>
                      <span className="font-mono text-slate-800 shrink-0">
                        {b.rate}% ({b.affected}/{b.total})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white border border-[#a4c3de]/80 rounded-2xl p-5 sm:p-6 shadow-xs space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#bcd7ee]/60">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-[#0e3b66]/10 text-[#0e3b66] border border-[#a4c3de]">
            <FlaskConical className="w-5 h-5" />
          </span>
          <h3 className="text-base font-bold text-[#102a48] tracking-tight">
            研究的病变发生率
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 筛选条件1：试验名称 (E01、E02、E03，支持单选、多选、全选，默认为全选) */}
          <div className="relative" ref={studyDropdownRef}>
            <div
              role="button"
              tabIndex={0}
              onClick={() => setIsStudyDropdownOpen(!isStudyDropdownOpen)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setIsStudyDropdownOpen(!isStudyDropdownOpen);
              }}
              className="flex items-center gap-1.5 bg-[#f0f6fc] border border-[#bcd7ee] px-3 py-1.5 rounded-lg text-xs text-[#102a48] cursor-pointer hover:border-[#a4c3de] transition-colors"
            >
              <Filter className="w-3.5 h-3.5 text-[#18446b]/60" />
              <span className="font-medium text-[#102a48]/70">试验名称:</span>
              <span className="font-semibold text-[#18446b] bg-white px-2 py-0.5 rounded border border-[#bcd7ee]">
                {studyBadgeText}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#18446b]/60" />
            </div>

            {isStudyDropdownOpen && (
              <div className="absolute z-20 top-full mt-1.5 left-0 w-52 bg-white border border-[#bcd7ee] rounded-xl shadow-lg p-2.5 space-y-2">
                <div className="text-[11px] font-medium text-slate-500 flex items-center justify-between pb-1 border-b border-slate-100">
                  <span>选择试验名称</span>
                  <span className="text-[#18446b] font-bold">
                    {isAllStudiesSelected ? '全选' : `${selectedStudies.length}/${STUDY_NAMES.length}`}
                  </span>
                </div>

                <div className="space-y-1">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleToggleStudy('全部')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') handleToggleStudy('全部');
                    }}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                      isAllStudiesSelected
                        ? 'bg-[#f0f6fc] text-[#18446b] font-semibold'
                        : 'text-slate-700 hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isAllStudiesSelected}
                        readOnly
                        className="rounded text-[#0e3b66] focus:ring-[#0e3b66] pointer-events-none"
                      />
                      <span>全部</span>
                    </div>
                    {isAllStudiesSelected && <Check className="w-3.5 h-3.5 text-[#0e3b66]" />}
                  </div>

                  {STUDY_NAMES.map(study => {
                    const isChecked = selectedStudies.includes(study);
                    return (
                      <div
                        key={study}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleToggleStudy(study)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') handleToggleStudy(study);
                        }}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-[#f0f6fc] text-[#18446b] font-semibold'
                            : 'text-slate-700 hover:bg-[#f8fafc]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            readOnly
                            className="rounded text-[#0e3b66] focus:ring-[#0e3b66] pointer-events-none"
                          />
                          <span>{study}</span>
                        </div>
                        {isChecked && <Check className="w-3.5 h-3.5 text-[#0e3b66]" />}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-1.5 border-t border-slate-100 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setIsStudyDropdownOpen(false)}
                    className="px-3 py-1 bg-[#0e3b66] text-white rounded text-xs font-medium hover:bg-[#12385c] cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 筛选条件2：背景性病变 (展示内容与逻辑与“背景性病变的统计”一致) */}
          <div className="relative" ref={lesionDropdownRef}>
            <div
              role="button"
              tabIndex={0}
              onClick={() => setIsLesionDropdownOpen(!isLesionDropdownOpen)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setIsLesionDropdownOpen(!isLesionDropdownOpen);
              }}
              className="flex items-center gap-1.5 bg-[#f0f6fc] border border-[#bcd7ee] px-3 py-1.5 rounded-lg text-xs text-[#102a48] cursor-pointer hover:border-[#a4c3de] transition-colors"
            >
              <span className="font-medium text-[#102a48]/70">背景性病变:</span>
              <span className="font-semibold text-[#18446b] bg-white px-2 py-0.5 rounded border border-[#bcd7ee]">
                {lesionBadgeText}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#18446b]/60" />
            </div>

            {isLesionDropdownOpen && (
              <div className="absolute z-20 top-full mt-1.5 right-0 w-64 bg-white border border-[#bcd7ee] rounded-xl shadow-lg p-2.5 space-y-2">
                <div className="text-[11px] font-medium text-slate-500 flex items-center justify-between pb-1 border-b border-slate-100">
                  <span>多选背景性病变</span>
                  <span className="text-[#18446b] font-bold">
                    {isAllLesionsSelected ? '全部' : `${selectedLesions.length}/${BACKGROUND_LESION_OPTIONS.length}`}
                  </span>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleToggleLesion('全部')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') handleToggleLesion('全部');
                    }}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                      isAllLesionsSelected
                        ? 'bg-[#f0f6fc] text-[#18446b] font-semibold'
                        : 'text-slate-700 hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isAllLesionsSelected}
                        readOnly
                        className="rounded text-[#0e3b66] focus:ring-[#0e3b66] pointer-events-none"
                      />
                      <span>全部</span>
                    </div>
                    {isAllLesionsSelected && <Check className="w-3.5 h-3.5 text-[#0e3b66]" />}
                  </div>

                  {BACKGROUND_LESION_OPTIONS.map(lesion => {
                    const isChecked = selectedLesions.includes(lesion);
                    return (
                      <div
                        key={lesion}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleToggleLesion(lesion)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') handleToggleLesion(lesion);
                        }}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-[#f0f6fc] text-[#18446b] font-semibold'
                            : 'text-slate-700 hover:bg-[#f8fafc]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            readOnly
                            className="rounded text-[#0e3b66] focus:ring-[#0e3b66] pointer-events-none"
                          />
                          <span className="truncate">{lesion}</span>
                        </div>
                        {isChecked && <Check className="w-3.5 h-3.5 text-[#0e3b66]" />}
                      </div>
                    );
                  })}
                </div>
                <div className="pt-1.5 border-t border-slate-100 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setIsLesionDropdownOpen(false)}
                    className="px-3 py-1 bg-[#0e3b66] text-white rounded text-xs font-medium hover:bg-[#12385c] cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 1) 图表部分 */}
      <div className="w-full bg-[#f8fafc] border border-[#bcd7ee]/60 p-4 rounded-xl">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-bold text-[#102a48] flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-[#0e3b66]" />
            <span>病变率 (%)</span>
          </h4>
        </div>

        {chartData.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-xs text-slate-400">
            请至少选择一个试验名称和一项背景性病变
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                <XAxis dataKey="studyName" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={11} unit="%" />
                <Tooltip content={renderCustomTooltip} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: 10 }} />
                {STUDY_DOSE_GROUPS.map(group => (
                  <Bar
                    key={group}
                    dataKey={group}
                    name={group}
                    fill={DOSE_BAR_COLORS[group]}
                    radius={[4, 4, 0, 0]}
                    onMouseEnter={() => setHoveredDoseGroup(group)}
                    onMouseLeave={() => setHoveredDoseGroup(null)}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 2) 表格部分：将图表中展示的内容以表格形式平铺展示 */}
      <div className="space-y-2">
        <div className="py-1 flex items-center justify-between">
          <span className="text-xs font-medium text-black">
            共{tableRows.length}条
          </span>
        </div>

        <div className="max-h-[340px] overflow-y-auto overflow-x-auto border border-slate-200/60 rounded-xl">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#f0f6fc] text-[#102a48] font-bold border-b border-[#bcd7ee] sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="py-2.5 px-3 font-bold text-[#102a48] whitespace-nowrap">试验名称</th>
                <th className="py-2.5 px-3 font-bold text-[#102a48] whitespace-nowrap">剂量组</th>
                <th className="py-2.5 px-3 font-bold text-[#102a48] whitespace-nowrap">病变率</th>
                {selectedLesions.map(lesion => (
                  <th key={lesion} className="py-2.5 px-3 font-bold text-[#102a48] whitespace-nowrap">
                    {lesion}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {tableRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={3 + selectedLesions.length}
                    className="py-8 text-center text-slate-400 text-xs"
                  >
                    暂无匹配的试验病变发生率数据
                  </td>
                </tr>
              ) : (
                tableRows.map(row => (
                  <tr key={row.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-2.5 px-3 text-black font-normal whitespace-nowrap">
                      {row.studyName}
                    </td>
                    <td className="py-2.5 px-3 text-black font-normal whitespace-nowrap">
                      {row.doseGroup}
                    </td>
                    <td className="py-2.5 px-3 text-black font-normal whitespace-nowrap">
                      {row.summary.rate}% ({row.summary.affected}/{row.summary.total})
                    </td>
                    {row.summary.breakdown.map(b => (
                      <td key={b.lesionName} className="py-2.5 px-3 text-black font-normal whitespace-nowrap">
                        {b.rate}% ({b.affected}/{b.total})
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
