'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts'
import { Tv, Film, PieChart as PieChartIcon } from 'lucide-react'
import { getRevenueByService } from '@/lib/api'
import { Skeleton } from '@/components/ui/Skeleton'

interface ServiceData {
  name: string
  value: number
  color: string
  icon: React.ReactNode
}

export function ServicePieChart() {
  const [data, setData] = useState<ServiceData[]>([])
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState('month')
  const [total, setTotal] = useState(0)

  useEffect(() => {
    loadData()
  }, [period])

  const loadData = async () => {
    try {
      const response = await getRevenueByService(period)
      const chartData: ServiceData[] = [
        {
          name: 'IPTV',
          value: response.iptv || 0,
          color: '#6366f1',
          icon: <Tv className="w-4 h-4" />,
        },
        {
          name: 'Plex',
          value: response.plex || 0,
          color: '#f59e0b',
          icon: <Film className="w-4 h-4" />,
        },
      ]
      // Filter out zero values
      setData(chartData.filter((d) => d.value > 0))
      setTotal(response.total || 0)
    } catch (error) {
      console.error('Failed to load service data:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
    }).format(value)
  }

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0]
      const percentage = total > 0 ? ((item.value / total) * 100).toFixed(1) : 0
      return (
        <div className="bg-gray-800/95 backdrop-blur-md border border-gray-700 rounded-lg p-3 shadow-xl">
          <div className="flex items-center gap-2 mb-1">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: item.payload.color }}
            />
            <span className="font-medium text-white">{item.name}</span>
          </div>
          <p className="text-sm text-gray-400">
            Revenue: <span className="text-white font-medium">{formatCurrency(item.value)}</span>
          </p>
          <p className="text-sm text-gray-400">
            Share: <span className="text-white font-medium">{percentage}%</span>
          </p>
        </div>
      )
    }
    return null
  }

  const renderCustomizedLabel = ({
    cx,
    cy,
    midAngle,
    innerRadius,
    outerRadius,
    percent,
  }: any) => {
    const RADIAN = Math.PI / 180
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5
    const x = cx + radius * Math.cos(-midAngle * RADIAN)
    const y = cy + radius * Math.sin(-midAngle * RADIAN)

    if (percent < 0.05) return null

    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor="middle"
        dominantBaseline="central"
        className="text-sm font-medium"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    )
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton variant="text" height={24} width={150} />
          <Skeleton variant="rounded" height={32} width={120} />
        </div>
        <div className="flex items-center justify-center">
          <Skeleton variant="circular" width={200} height={200} />
        </div>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-warning-500/20">
            <PieChartIcon className="w-4 h-4 text-warning-400" />
          </div>
          <h3 className="font-semibold text-white">Revenue by Service</h3>
        </div>
        <div className="flex rounded-lg bg-gray-800/50 border border-gray-700/50 p-0.5">
          {['month', 'quarter', 'year'].map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all capitalize ${
                period === p
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Chart */}
      {data.length > 0 ? (
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                paddingAngle={3}
                dataKey="value"
                labelLine={false}
                label={renderCustomizedLabel}
              >
                {data.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.color}
                    stroke={entry.color}
                    strokeWidth={2}
                  />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[250px] flex items-center justify-center text-gray-400">
          No revenue data available
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center justify-center gap-6">
        {data.map((item) => (
          <motion.div
            key={item.name}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-2"
          >
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="text-sm text-gray-300">{item.name}</span>
            <span className="text-sm font-medium text-white">
              {formatCurrency(item.value)}
            </span>
          </motion.div>
        ))}
      </div>

      {/* Total */}
      <div className="text-center pt-2 border-t border-gray-700/50">
        <p className="text-sm text-gray-400">Total Revenue</p>
        <p className="text-2xl font-bold text-white">{formatCurrency(total)}</p>
      </div>
    </motion.div>
  )
}
