import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  Dna,
  Filter,
  TrendingUp,
  ChevronDown,
  Check
} from 'lucide-react';
import {
  BACKGROUND_LESION_MATRIX,
  BACKGROUND_LESION_OPTIONS,
  RODENT_STRAINS,
  RodentStrain,
  BackgroundLesionName
} from '../../data/toxicologyStatsData';

interface BackgroundLesionsSectionProps {
  projectId?: string;
  timeRange?: 'all' | '1year' | '3years' | '5years' | 'custom';
}

const MALE_COLORS = ['#1d4ed8', '#2563eb', '#60a5fa', '#93c5fd'];
const FEMALE_COLORS = ['#be185d', '#db2777', '#f472b6', '#f9a8d4'];

export const BackgroundLesionsSection: React.FC<BackgroundLesionsSectionProps> = ({
  projectId = 'all',
  timeRange = 'all'
}) => {
  const [selectedStrains, setSelectedStrains] = useState<RodentStrain[]>([...RODENT_STRAINS]);
  const [isStrainDropdownOpen, setIsStrainDropdownOpen] = useState<boolean>(false);
  const [selectedGender, setSelectedGender] = useState<string>('全部');
  const [selectedLesions, setSelectedLesions] = useState<BackgroundLesionName[]>([...BACKGROUND_LESION_OPTIONS]);
  const [isLesionDropdownOpen, setIsLesionDropdownOpen] = useState<boolean>(false);

  const strainDropdownRef = useRef<HTMLDivElement | null>(null);
  const lesionDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedStrains([...RODENT_STRAINS]);
    setSelectedGender('全部');
    setSelectedLesions([...BACKGROUND_LESION_OPTIONS]);
  }, [projectId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (strainDropdownRef.current && !strainDropdownRef.current.contains(e.target as Node)) {
        setIsStrainDropdownOpen(false);
      }
      if (lesionDropdownRef.current && !lesionDropdownRef.current.contains(e.target as Node)) {
        setIsLesionDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isAllStrainsSelected = selectedStrains.length === RODENT_STRAINS.length;
  const isAllLesionsSelected = selectedLesions.length === BACKGROUND_LESION_OPTIONS.length;

  const handleToggleStrain = (strain: RodentStrain | '全部') => {
    if (strain === '全部') {
      setSelectedStrains(isAllStrainsSelected ? [] : [...RODENT_STRAINS]);
      return;
    }
    if (selectedStrains.includes(strain)) {
      setSelectedStrains(selectedStrains.filter(s => s !== strain));
    } else {
      // Preserve canonical order
      setSelectedStrains(RODENT_STRAINS.filter(s => s === strain || selectedStrains.includes(s)));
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

  const strainBadgeText = useMemo(() => {
    if (isAllStrainsSelected) return '全部';
    if (selectedStrains.length === 0) return '请选择';
    if (selectedStrains.length === 1) return selectedStrains[0];
    if (selectedStrains.length === 2) return `${selectedStrains[0]}、${selectedStrains[1]}`;
    return `已选 ${selectedStrains.length} 项`;
  }, [isAllStrainsSelected, selectedStrains]);

  const lesionBadgeText = useMemo(() => {
    if (isAllLesionsSelected) return '全部';
    if (selectedLesions.length === 0) return '请选择';
    if (selectedLesions.length === 1) return selectedLesions[0];
    return `已选 ${selectedLesions.length} 项`;
  }, [isAllLesionsSelected, selectedLesions]);

  const currentDataset = useMemo(() => {
    const ratio =
      timeRange === '1year'
        ? 0.25
        : timeRange === '3years'
        ? 0.6
        : timeRange === '5years'
        ? 0.85
        : 1;
    if (ratio === 1) return BACKGROUND_LESION_MATRIX;
    return BACKGROUND_LESION_MATRIX.map(row => {
      const scaledStrains = {} as Record<RodentStrain, { affected: number; total: number; rate: number }>;
      RODENT_STRAINS.forEach(strain => {
        const m = row.strains[strain];
        const affected = Math.max(1, Math.round(m.affected * ratio));
        const total = Math.max(10, Math.round(m.total * ratio));
        scaledStrains[strain] = {
          affected,
          total,
          rate: Number(((affected / total) * 100).toFixed(1)),
        };
      });
      return {
        ...row,
        strains: scaledStrains,
      };
    });
  }, [timeRange]);

  const filteredData = useMemo(() => {
    if (selectedStrains.length === 0 || selectedLesions.length === 0) return [];
    return currentDataset.filter(item => {
      if (!selectedLesions.includes(item.lesionName)) return false;
      if (selectedGender !== '全部' && item.gender !== selectedGender) return false;
      return true;
    });
  }, [currentDataset, selectedStrains, selectedLesions, selectedGender]);

  const chartData = useMemo(() => {
    if (selectedStrains.length === 0 || selectedLesions.length === 0) return [];
    const distinctLesions = BACKGROUND_LESION_OPTIONS.filter(l =>
      filteredData.some(item => item.lesionName === l)
    );
    return distinctLesions.map(lesion => {
      const maleRow = filteredData.find(item => item.lesionName === lesion && item.gender === '雄性');
      const femaleRow = filteredData.find(item => item.lesionName === lesion && item.gender === '雌性');
      const entry: Record<string, any> = {
        name: lesion,
        shortLabel: lesion,
      };
      selectedStrains.forEach(strain => {
        const m = maleRow?.strains[strain];
        const f = femaleRow?.strains[strain];
        entry[`male_${strain}`] = m ? m.rate : 0;
        entry[`maleCount_${strain}`] = m ? `${m.affected}/${m.total}` : '-';
        entry[`female_${strain}`] = f ? f.rate : 0;
        entry[`femaleCount_${strain}`] = f ? `${f.affected}/${f.total}` : '-';
      });
      return entry;
    });
  }, [filteredData, selectedStrains, selectedLesions]);

  const tooltipStyle = {
    backgroundColor: '#ffffff',
    borderColor: '#bcd7ee',
    borderRadius: 8,
    fontSize: 12,
    color: '#102a48',
    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
  };

  return (
    <div className="bg-white border border-[#a4c3de]/80 rounded-2xl p-5 sm:p-6 shadow-xs space-y-6">
      {/* Header & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#bcd7ee]/60">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-[#0e3b66]/10 text-[#0e3b66] border border-[#a4c3de]">
            <Dna className="w-5 h-5" />
          </span>
          <h3 className="text-base font-bold text-[#102a48] tracking-tight">
            背景性病变的统计
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 1. 动物种属：支持单选、多选鼠种及全部 */}
          <div className="relative" ref={strainDropdownRef}>
            <div
              role="button"
              tabIndex={0}
              onClick={() => setIsStrainDropdownOpen(!isStrainDropdownOpen)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setIsStrainDropdownOpen(!isStrainDropdownOpen);
              }}
              className="flex items-center gap-1.5 bg-[#f0f6fc] border border-[#bcd7ee] px-3 py-1.5 rounded-lg text-xs text-[#102a48] cursor-pointer hover:border-[#a4c3de] transition-colors"
            >
              <Filter className="w-3.5 h-3.5 text-[#18446b]/60" />
              <span className="font-medium text-[#102a48]/70">动物种属:</span>
              <span className="font-semibold text-[#18446b] bg-white px-2 py-0.5 rounded border border-[#bcd7ee]">
                {strainBadgeText}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#18446b]/60" />
            </div>

            {isStrainDropdownOpen && (
              <div className="absolute z-20 top-full mt-1.5 left-0 w-60 bg-white border border-[#bcd7ee] rounded-xl shadow-lg p-2.5 space-y-2">
                <div className="text-[11px] font-medium text-slate-500 flex items-center justify-between pb-1 border-b border-slate-100">
                  <span>选择动物种属</span>
                  <span className="text-[#18446b] font-bold">
                    {isAllStrainsSelected ? '全部' : `${selectedStrains.length}/${RODENT_STRAINS.length}`}
                  </span>
                </div>

                <div className="space-y-1">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleToggleStrain('全部')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') handleToggleStrain('全部');
                    }}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                      isAllStrainsSelected
                        ? 'bg-[#f0f6fc] text-[#18446b] font-semibold'
                        : 'text-slate-700 hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isAllStrainsSelected}
                        readOnly
                        className="rounded text-[#0e3b66] focus:ring-[#0e3b66] pointer-events-none"
                      />
                      <span>全部</span>
                    </div>
                    {isAllStrainsSelected && <Check className="w-3.5 h-3.5 text-[#0e3b66]" />}
                  </div>

                  {RODENT_STRAINS.map(strain => {
                    const isChecked = selectedStrains.includes(strain);
                    return (
                      <div
                        key={strain}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleToggleStrain(strain)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') handleToggleStrain(strain);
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
                          <span>{strain}</span>
                        </div>
                        {isChecked && <Check className="w-3.5 h-3.5 text-[#0e3b66]" />}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-1.5 border-t border-slate-100 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setIsStrainDropdownOpen(false)}
                    className="px-3 py-1 bg-[#0e3b66] text-white rounded text-xs font-medium hover:bg-[#12385c] cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. 性别 */}
          <div className="flex items-center gap-1.5 bg-[#f0f6fc] border border-[#bcd7ee] px-3 py-1.5 rounded-lg text-xs text-[#102a48]">
            <span className="font-medium text-[#102a48]/70">性别:</span>
            <select
              value={selectedGender}
              onChange={(e) => setSelectedGender(e.target.value)}
              aria-label="筛选性别"
              className="bg-transparent font-medium text-[#102a48] focus:outline-hidden cursor-pointer"
            >
              <option value="全部">全部</option>
              <option value="雄性">雄性</option>
              <option value="雌性">雌性</option>
            </select>
          </div>

          {/* 3. 背景性病变：多选，默认全部 */}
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

      {/* Visual Chart */}
      <div className="w-full bg-[#f8fafc] border border-[#bcd7ee]/60 p-4 rounded-xl">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-bold text-[#102a48] flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-[#0e3b66]" />
            <span>病变率 (%)</span>
          </h4>
        </div>

        {chartData.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-xs text-slate-400">
            请至少选择一个动物种属和一项背景性病变
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                <XAxis
                  dataKey="shortLabel"
                  stroke="#64748b"
                  fontSize={11}
                  angle={-15}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis stroke="#64748b" fontSize={11} unit="%" />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: any, name: any, item: any) => {
                    const dataKey = String(item?.dataKey || '');
                    const isMale = dataKey.startsWith('male_');
                    const strain = dataKey.replace(/^male_|^female_/, '');
                    const count = isMale
                      ? item?.payload?.[`maleCount_${strain}`]
                      : item?.payload?.[`femaleCount_${strain}`];
                    return [`${value}% (${count || '-'})`, name];
                  }}
                  labelFormatter={(_label, payload) => {
                    if (payload && payload.length > 0) {
                      return payload[0].payload.name;
                    }
                    return '';
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: 10 }} />
                {(selectedGender === '全部' || selectedGender === '雄性') &&
                  selectedStrains.map((strain, idx) => (
                    <Bar
                      key={`male_${strain}`}
                      dataKey={`male_${strain}`}
                      name={`${strain} (雄性)`}
                      fill={MALE_COLORS[idx % MALE_COLORS.length]}
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
                {(selectedGender === '全部' || selectedGender === '雌性') &&
                  selectedStrains.map((strain, idx) => (
                    <Bar
                      key={`female_${strain}`}
                      dataKey={`female_${strain}`}
                      name={`${strain} (雌性)`}
                      fill={FEMALE_COLORS[idx % FEMALE_COLORS.length]}
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Detailed Table */}
      <div className="space-y-2">
        <div className="py-1 flex items-center justify-between">
          <span className="text-xs font-medium text-black">
            共{filteredData.length}条
          </span>
        </div>

        <div className="max-h-[340px] overflow-y-auto overflow-x-auto border border-slate-200/60 rounded-xl">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#f0f6fc] text-[#102a48] font-bold border-b border-[#bcd7ee] sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="py-2.5 px-3 font-bold text-[#102a48] whitespace-nowrap">背景性病变</th>
                <th className="py-2.5 px-3 font-bold text-[#102a48] whitespace-nowrap">动物性别</th>
                {selectedStrains.map(strain => (
                  <th key={strain} className="py-2.5 px-3 font-bold text-[#102a48] whitespace-nowrap">
                    {strain} 病变率
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredData.length === 0 ? (
                <tr>
                  <td
                    colSpan={2 + selectedStrains.length}
                    className="py-8 text-center text-slate-400 text-xs"
                  >
                    暂无匹配的背景性病变数据
                  </td>
                </tr>
              ) : (
                filteredData.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-2.5 px-3 text-black font-normal whitespace-nowrap">
                      {item.lesionName}
                    </td>
                    <td className="py-2.5 px-3 text-black font-normal whitespace-nowrap">
                      {item.gender}
                    </td>
                    {selectedStrains.map(strain => {
                      const metric = item.strains[strain];
                      return (
                        <td key={strain} className="py-2.5 px-3 text-black font-normal whitespace-nowrap">
                          {metric ? `${metric.rate}% (${metric.affected}/${metric.total})` : '-'}
                        </td>
                      );
                    })}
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
