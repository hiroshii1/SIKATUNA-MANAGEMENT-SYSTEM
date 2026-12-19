import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  CardActionArea,
  Paper,
  Button,
  Divider,
  CircularProgress,
  Alert,
  Stack,
  Tooltip,
  Chip,
  Avatar
} from '@mui/material';
import {
  People,
  Male,
  Female,
  HowToVote,
  Home,
  PendingActions,
  Accessible,
  Elderly,
  Diversity3,
  ArrowForward,
  PersonOff
} from '@mui/icons-material';
import { useAuth } from '../components/AuthContext';
import { getResidents } from '../api/residentsApi';
import { getHouseholds } from '../api/householdsApi';
import { getComplaints } from '../api/complaintsApi';
import sikatunaLogo from '../assets/sikatuna-logo.jpg';

// Cohesive, minimalist cool-slate design tokens
const UI = {
  canvas: '#d8e1ec',
  surface: '#e6eef8',
  subtleSurface: '#f1f5f9',
  tileBg: '#eef4fb',
  border: '#94a3b8',
  softBorder: '#cbd5e1',
  tileBorder: '#b6cce6',
  track: '#cbd5e1',
  ink: '#0f172a',
  muted: '#334155',
  primary: '#1976d2',
  primaryTint: '#d4e4f7',
  primaryBorder: '#7cb3f0',
  shadow: '0 3px 12px rgba(15, 23, 42, 0.08)',
  hoverShadow: '0 8px 20px rgba(15, 23, 42, 0.14)',
};

const extractArray = (res) => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.data)) return res.data.data;
  if (Array.isArray(res?.data?.complaints)) return res.data.complaints;
  return [];
};

const getHouseholdMemberCount = (household) => {
  const explicit = Number(household.total_family_member || household.total_members || 0);
  if (explicit > 0) return explicit;
  const raw = household.household_member;
  if (Array.isArray(raw)) return raw.filter(Boolean).length;
  if (!raw) return household.head_of_family ? 1 : 0;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter(Boolean).length;
  } catch {
    // Legacy free-text format
  }
  return String(raw)
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;
};

const calculateAge = (dob) => {
  if (!dob) return null;
  const birthDate = new Date(dob);
  if (Number.isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
};

/**
 * Minimalist SVG Donut Chart
 */
function DonutChart({ segments, centerValue, centerLabel, size = 128, strokeWidth = 14 }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  let cumulativePercent = 0;

  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0, mx: 'auto' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={UI.track}
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((seg) => {
              const percent = seg.value / total;
              const dashLength = percent * circumference;
              const dashOffset = -cumulativePercent * circumference;
              cumulativePercent += percent;

              return (
                <circle
                  key={seg.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="transparent"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashLength} ${circumference - dashLength}`}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dasharray 0.4s ease' }}
                />
              );
            })}
      </svg>
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          px: 1,
        }}
      >
        <Typography variant="h6" fontWeight={800} lineHeight={1.1} sx={{ color: UI.ink }}>
          {centerValue}
        </Typography>
        <Typography variant="caption" sx={{ color: UI.muted, fontSize: '0.78rem', mt: 0.25 }}>
          {centerLabel}
        </Typography>
      </Box>
    </Box>
  );
}

/**
 * Minimalist Vertical Column Chart with horizontal gridlines
 */
function ColumnChart({ data, maxVal, barColor = UI.primary }) {
  const chartHeight = 148;
  const gridLevels = [1, 0.5, 0];

  return (
    <Box sx={{ position: 'relative', pt: 2.5, pb: 0.5 }}>
      <Box
        sx={{
          position: 'relative',
          height: chartHeight,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-around',
          gap: { xs: 1.5, sm: 3 },
          px: { xs: 1, sm: 2 },
        }}
      >
        {gridLevels.map((lvl) => (
          <Box
            key={lvl}
            sx={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: `${lvl * 100}%`,
              borderBottom: lvl === 0 ? `1px solid ${UI.border}` : `1px dashed ${UI.border}`,
              pointerEvents: 'none',
            }}
          />
        ))}

        {data.map((item) => {
          const heightPct = maxVal > 0 ? Math.round((item.count / maxVal) * 100) : 0;
          return (
            <Tooltip
              key={item.label}
              title={`${item.caption} (${item.label} members): ${item.count} household${item.count === 1 ? '' : 's'}`}
              arrow
            >
              <Box
                sx={{
                  position: 'relative',
                  zIndex: 1,
                  flex: 1,
                  maxWidth: 72,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                }}
              >
                <Typography variant="body2" fontWeight={800} sx={{ color: UI.ink, mb: 0.5, fontSize: '0.9rem' }}>
                  {item.count}
                </Typography>
                <Box
                  sx={{
                    width: '100%',
                    maxWidth: 42,
                    height: `${Math.max(heightPct, item.count > 0 ? 6 : 2)}%`,
                    minHeight: item.count > 0 ? 8 : 3,
                    borderRadius: '6px 6px 0 0',
                    bgcolor: item.count > 0 ? barColor : UI.track,
                    opacity: item.count > 0 ? 0.9 : 0.6,
                    transition: 'height 0.4s ease, opacity 0.2s ease',
                    '&:hover': { opacity: 1 },
                  }}
                />
              </Box>
            </Tooltip>
          );
        })}
      </Box>

      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-around',
          gap: { xs: 1.5, sm: 3 },
          px: { xs: 1, sm: 2 },
          mt: 1,
        }}
      >
        {data.map((item) => (
          <Box key={item.label} sx={{ flex: 1, maxWidth: 72, textAlign: 'center' }}>
            <Typography variant="caption" fontWeight={700} display="block" sx={{ color: UI.ink, lineHeight: 1.2 }}>
              {item.label}
            </Typography>
            <Typography variant="caption" display="block" sx={{ color: UI.muted, fontSize: '0.75rem' }}>
              {item.caption}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/**
 * Minimalist Horizontal Stat Bar Row
 */
function StatBarRow({
  label,
  count,
  pct,
  barWidthPct,
  barColor = UI.primary,
  pillBg = UI.primaryTint,
  pillColor = UI.primary,
  highlightCount = false,
}) {
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.6, gap: 1 }}>
        <Typography variant="body2" fontWeight={600} sx={{ color: UI.ink }} noWrap>
          {label}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
          <Box
            component="span"
            sx={{
              px: 1.2,
              py: 0.15,
              borderRadius: 1.5,
              bgcolor: pillBg,
              color: pillColor,
              fontWeight: 800,
              fontSize: highlightCount ? '1.08rem' : '0.95rem',
              lineHeight: 1.35,
              minWidth: 36,
              textAlign: 'center',
            }}
          >
            {count}
          </Box>
          <Typography variant="caption" fontWeight={600} sx={{ color: UI.muted, minWidth: 42, textAlign: 'right' }}>
            {pct}%
          </Typography>
        </Box>
      </Box>
      <Box sx={{ width: '100%', height: 8, borderRadius: 99, bgcolor: UI.track, overflow: 'hidden' }}>
        <Box
          sx={{
            width: `${barWidthPct}%`,
            height: '100%',
            borderRadius: 99,
            bgcolor: barColor,
            transition: 'width 0.4s ease',
          }}
        />
      </Box>
    </Box>
  );
}

/**
 * Unified Section Header
 */
function SectionHeader({ title, subtitle, actionLabel, actionTo, badge, accentColor = UI.primary, accentHoverBg = UI.primaryTint }) {
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 1.5,
        mb: 2,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="h6" fontWeight={700} sx={{ color: UI.ink, letterSpacing: -0.2 }}>
            {title}
          </Typography>
          {badge}
        </Box>
        <Typography variant="caption" sx={{ color: UI.muted }} display="block">
          {subtitle}
        </Typography>
      </Box>
      {actionTo && (
        <Button
          component={RouterLink}
          to={actionTo}
          size="small"
          endIcon={<ArrowForward sx={{ fontSize: 16 }} />}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            color: accentColor,
            borderRadius: 2,
            px: 1.5,
            '&:hover': { bgcolor: accentHoverBg },
          }}
        >
          {actionLabel}
        </Button>
      )}
    </Box>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeResidents, setActiveResidents] = useState([]);
  const [inactiveResidents, setInactiveResidents] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [complaints, setComplaints] = useState([]);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError('');

    const results = await Promise.allSettled([
      getResidents('active'),
      getResidents('inactive'),
      getHouseholds(),
      getComplaints(),
    ]);

    const failedModules = [];

    if (results[0].status === 'fulfilled') setActiveResidents(extractArray(results[0].value));
    else failedModules.push('Active Residents');

    if (results[1].status === 'fulfilled') setInactiveResidents(extractArray(results[1].value));
    else failedModules.push('Inactive Residents');

    if (results[2].status === 'fulfilled') setHouseholds(extractArray(results[2].value));
    else failedModules.push('Households');

    if (results[3].status === 'fulfilled') setComplaints(extractArray(results[3].value));
    else failedModules.push('Complaints');

    if (failedModules.length > 0) {
      setError(`Some module data could not be loaded: ${failedModules.join(', ')}.`);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Residents stats
  const residentStats = useMemo(() => {
    const total = activeResidents.length;
    const male = activeResidents.filter((r) => (r.gender || '').toLowerCase() === 'male').length;
    const female = activeResidents.filter((r) => (r.gender || '').toLowerCase() === 'female').length;
    const otherGender = Math.max(0, total - male - female);
    const voters = activeResidents.filter((r) => Boolean(r.is_voter)).length;
    const nonVoters = Math.max(0, total - voters);
    const voterRate = total > 0 ? Math.round((voters / total) * 100) : 0;

    const pwd = activeResidents.filter((r) => (r.special_classification || '').toLowerCase() === 'pwd').length;
    const senior = activeResidents.filter((r) => (r.special_classification || '').toLowerCase() === 'senior citizen').length;
    const soloParent = activeResidents.filter((r) => (r.special_classification || '').toLowerCase() === 'solo parent').length;
    const indigenous = activeResidents.filter((r) => (r.special_classification || '').toLowerCase() === 'indigenous people').length;

    const ageCounts = { children: 0, youth: 0, adults: 0, middleAged: 0, seniors: 0, unspecified: 0 };
    activeResidents.forEach((r) => {
      const age = calculateAge(r.dob);
      if (age === null) ageCounts.unspecified += 1;
      else if (age <= 14) ageCounts.children += 1;
      else if (age <= 24) ageCounts.youth += 1;
      else if (age <= 44) ageCounts.adults += 1;
      else if (age <= 59) ageCounts.middleAged += 1;
      else ageCounts.seniors += 1;
    });

    const ageGroups = [
      { label: 'Children (0–14)', count: ageCounts.children },
      { label: 'Youth (15–24)', count: ageCounts.youth },
      { label: 'Adults (25–44)', count: ageCounts.adults },
      { label: 'Middle-Aged (45–59)', count: ageCounts.middleAged },
      { label: 'Senior Citizens (60+)', count: ageCounts.seniors },
      ...(ageCounts.unspecified > 0 ? [{ label: 'No Birthdate', count: ageCounts.unspecified }] : []),
    ];

    return {
      total,
      inactive: inactiveResidents.length,
      male,
      female,
      otherGender,
      voters,
      nonVoters,
      voterRate,
      pwd,
      senior,
      soloParent,
      indigenous,
      ageGroups,
    };
  }, [activeResidents, inactiveResidents]);

  // Households stats
  const householdStats = useMemo(() => {
    const total = households.length;
    const memberCounts = households.map((h) => getHouseholdMemberCount(h));
    const totalMembers = memberCounts.reduce((sum, n) => sum + n, 0);

    const sizeBuckets = [
      { label: '1', caption: 'Single', count: memberCounts.filter((n) => n <= 1).length },
      { label: '2–5', caption: 'Small', count: memberCounts.filter((n) => n >= 2 && n <= 5).length },
      { label: '6–10', caption: 'Medium', count: memberCounts.filter((n) => n >= 6 && n <= 10).length },
      { label: '11+', caption: 'Large', count: memberCounts.filter((n) => n >= 11).length },
    ];
    const maxBucketCount = Math.max(...sizeBuckets.map((b) => b.count), 1);

    const streetCounts = households.reduce((acc, h) => {
      const street = (h.street_name || 'Unassigned Street').trim();
      acc[street] = (acc[street] || 0) + 1;
      return acc;
    }, {});

    const topStreets = Object.entries(streetCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const maxStreetCount = Math.max(...topStreets.map(([, c]) => c), 1);

    return { total, totalMembers, sizeBuckets, maxBucketCount, topStreets, maxStreetCount };
  }, [households]);

  // Complaints stats
  const complaintStats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter((c) => (c.status || '').toLowerCase() === 'pending').length;
    const investigating = complaints.filter((c) =>
      ['under investigation', 'investigating'].includes((c.status || '').toLowerCase())
    ).length;
    const resolved = complaints.filter((c) => (c.status || '').toLowerCase() === 'resolved').length;
    const dismissed = complaints.filter((c) =>
      ['dismissed', 'rejected'].includes((c.status || '').toLowerCase())
    ).length;
    const activeCases = pending + investigating;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    return { total, pending, investigating, resolved, dismissed, activeCases, resolutionRate };
  }, [complaints]);

  const todayLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  // 9 Balanced System Summary Tiles (3x3 grid on desktop)
  const summaryTiles = [
    {
      label: 'Population',
      value: residentStats.total,
      icon: <People sx={{ fontSize: 30 }} />,
      accent: '#dc2626',
      to: '/residents?status=active',
    },
    {
      label: 'Male',
      value: residentStats.male,
      icon: <Male sx={{ fontSize: 30 }} />,
      accent: '#1d4ed8',
      to: '/residents?status=active',
    },
    {
      label: 'Female',
      value: residentStats.female,
      icon: <Female sx={{ fontSize: 30 }} />,
      accent: '#be185d',
      to: '/residents?status=active',
    },
    {
      label: 'Registered Voters',
      value: residentStats.voters,
      icon: <HowToVote sx={{ fontSize: 30 }} />,
      accent: '#15803d',
      to: '/residents?status=active',
    },
    {
      label: 'Total Households',
      value: householdStats.total,
      icon: <Home sx={{ fontSize: 30 }} />,
      accent: '#0f766e',
      to: '/households',
    },
    {
      label: 'Active Complaints',
      value: complaintStats.activeCases,
      icon: <PendingActions sx={{ fontSize: 30 }} />,
      accent: '#d97706',
      to: '/complaint',
    },
    {
      label: 'PWD Members',
      value: residentStats.pwd,
      icon: <Accessible sx={{ fontSize: 30 }} />,
      accent: '#6d28d9',
      to: '/residents?status=active',
    },
    {
      label: 'Senior Citizens',
      value: residentStats.senior,
      icon: <Elderly sx={{ fontSize: 30 }} />,
      accent: '#7e22ce',
      to: '/residents?status=active',
    },
    {
      label: 'Solo Parents & IP',
      value: residentStats.soloParent + residentStats.indigenous,
      caption: `${residentStats.soloParent} Solo Parent • ${residentStats.indigenous} IP`,
      icon: <Diversity3 sx={{ fontSize: 30 }} />,
      accent: '#0284c7',
      to: '/residents?status=active',
    },
  ];

  const genderSegments = [
    { label: 'Male', value: residentStats.male, color: '#1976d2' },
    { label: 'Female', value: residentStats.female, color: '#64b5f6' },
    ...(residentStats.otherGender > 0
      ? [{ label: 'Other', value: residentStats.otherGender, color: '#94a3b8' }]
      : []),
  ];

  const voterSegments = [
    { label: 'Voters', value: residentStats.voters, color: '#1976d2' },
    { label: 'Non-Voters', value: residentStats.nonVoters, color: '#cbd5e1' },
  ];

  const complaintSegments = [
    { label: 'Pending', count: complaintStats.pending, color: '#0288d1', bg: '#e0f2fe', border: '#7dd3fc' },
    { label: 'Investigating', count: complaintStats.investigating, color: '#ed6c02', bg: '#ffedd5', border: '#fdba74' },
    { label: 'Resolved', count: complaintStats.resolved, color: '#2e7d32', bg: '#dcfce7', border: '#86efac' },
    { label: 'Dismissed', count: complaintStats.dismissed, color: '#64748b', bg: '#e2e8f0', border: '#cbd5e1' },
  ];

  const complaintDonutSegments = complaintSegments.map((s) => ({
    label: s.label,
    value: s.count,
    color: s.color,
  }));

  const householdTheme = {
    accent: '#1565c0',
    accentTint: '#bfdbfe',
    border: '#60a5fa',
    softBorder: '#93c5fd',
    panelBg: 'linear-gradient(180deg, #c2d6ee 0%, #d3e3f5 100%)',
    innerBg: '#e8f1fb',
  };

  const panelSx = {
    p: { xs: 2.5, sm: 3 },
    borderRadius: 3,
    border: `1.5px solid ${householdTheme.border}`,
    background: householdTheme.panelBg,
    boxShadow: UI.shadow,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
  };

  const innerBoxSx = {
    p: 2.25,
    borderRadius: 2.5,
    bgcolor: householdTheme.innerBg,
    border: `1px solid ${householdTheme.softBorder}`,
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
  };

  return (
    <Box
      sx={{
        width: '100%',
        flex: 1,
        minHeight: 'calc(100vh - 64px)',
        bgcolor: UI.canvas,
        px: { xs: 2, sm: 3, md: 4 },
        py: { xs: 2.5, sm: 3 },
      }}
    >
      {/* Welcome Banner with Barangay Sikatuna Village Official Seal */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2, sm: 2.75 },
          mb: 3,
          borderRadius: 3,
          background: 'linear-gradient(135deg, #0d3b66 0%, #1565c0 60%, #1e88e5 100%)',
          color: 'white',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 2,
          boxShadow: '0 6px 20px rgba(13, 59, 102, 0.25)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Avatar
            src={sikatunaLogo}
            alt="Barangay Sikatuna Village Seal"
            sx={{
              width: { xs: 56, sm: 66 },
              height: { xs: 56, sm: 66 },
              bgcolor: 'white',
              border: '2px solid rgba(255,255,255,0.85)',
              boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
              flexShrink: 0,
            }}
          />
          <Box>
            <Typography
              variant="h5"
              component="h1"
              fontWeight={800}
              sx={{ fontSize: { xs: '1.25rem', sm: '1.55rem' }, lineHeight: 1.2 }}
            >
              Welcome Back, {user?.username}
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.92, mt: 0.35 }}>
              Barangay Sikatuna Village, Lungsod Quezon • Today is {todayLabel}
            </Typography>
          </Box>
        </Box>

        <Chip
          label={user?.role === 'super_admin' ? 'Super Admin' : 'Sub Admin'}
          sx={{
            bgcolor: 'rgba(255, 255, 255, 0.18)',
            color: 'white',
            fontWeight: 700,
            border: '1px solid rgba(255, 255, 255, 0.35)',
          }}
        />
      </Paper>

      {error && (
        <Alert severity="warning" sx={{ mb: 3, borderRadius: 2.5 }}>
          {error}
        </Alert>
      )}

      {/* BIMS-Inspired 3x3 System Stat Tiles Grid */}
      <Grid container spacing={2} sx={{ mb: 3.5 }}>
        {summaryTiles.map((tile) => (
          <Grid key={tile.label} size={{ xs: 12, sm: 6, md: 4 }}>
            <Card
              elevation={0}
              sx={{
                height: '100%',
                borderRadius: 2.5,
                background: householdTheme.panelBg,
                border: `1.5px solid ${householdTheme.border}`,
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.08)',
                transition: 'transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease',
                '&:hover': {
                  transform: 'translateY(-2px)',
                  boxShadow: UI.hoverShadow,
                  borderColor: UI.primary,
                },
              }}
            >
              <CardActionArea component={RouterLink} to={tile.to} sx={{ height: '100%' }}>
                <CardContent
                  sx={{
                    p: 2.25,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      variant="h4"
                      fontWeight={800}
                      sx={{
                        color: '#000000',
                        fontSize: { xs: '1.85rem', sm: '2.1rem' },
                        lineHeight: 1.1,
                      }}
                    >
                      {tile.value}
                    </Typography>
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      sx={{ color: UI.muted, mt: 0.4 }}
                      noWrap
                    >
                      {tile.label}
                    </Typography>
                    {tile.caption && (
                      <Typography variant="caption" sx={{ color: UI.muted, opacity: 0.85 }} display="block" noWrap>
                        {tile.caption}
                      </Typography>
                    )}
                  </Box>

                  <Box
                    sx={{
                      width: 52,
                      height: 52,
                      borderRadius: 2.5,
                      bgcolor: `${tile.accent}14`,
                      border: `1px solid ${tile.accent}33`,
                      color: tile.accent,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {tile.icon}
                  </Box>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Graphs & Detailed Statistics Below */}
      <Grid container spacing={3}>
        {/* 1. Complaints Overview */}
        <Grid size={{ xs: 12 }}>
          <Paper elevation={0} sx={panelSx}>
            <SectionHeader
              title="Complaints Overview"
              subtitle={`Summary across ${complaintStats.total} recorded complaint${complaintStats.total === 1 ? '' : 's'}`}
              actionLabel="Manage Complaints"
              actionTo="/complaint"
              badge={
                <Chip
                  size="small"
                  label={`${complaintStats.activeCases} Active`}
                  sx={{
                    bgcolor: complaintStats.activeCases > 0 ? '#fff7ed' : '#f0fdf4',
                    color: complaintStats.activeCases > 0 ? '#c2410c' : '#15803d',
                    border: `1px solid ${complaintStats.activeCases > 0 ? '#fed7aa' : '#bbf7d0'}`,
                    fontWeight: 700,
                  }}
                />
              }
            />

            <Divider sx={{ mb: 2.5, borderColor: UI.softBorder }} />

            <Grid container spacing={2.5} alignItems="stretch">
              <Grid size={{ xs: 12, md: 3 }}>
                <Box
                  sx={{
                    ...innerBoxSx,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Typography variant="caption" fontWeight={700} sx={{ color: UI.muted, textTransform: 'uppercase', letterSpacing: 0.5, mb: 1.5 }}>
                    Resolution Rate
                  </Typography>
                  <DonutChart
                    segments={complaintDonutSegments}
                    centerValue={`${complaintStats.resolutionRate}%`}
                    centerLabel="Resolved"
                    size={128}
                  />
                  <Typography variant="caption" sx={{ color: UI.muted, mt: 1.5, fontWeight: 500 }}>
                    {complaintStats.resolved} of {complaintStats.total} resolved
                  </Typography>
                </Box>
              </Grid>

              <Grid size={{ xs: 12, md: 9 }} sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 2.5 }}>
                <Grid container spacing={2}>
                  {complaintSegments.map((item) => {
                    const pct = complaintStats.total > 0 ? Math.round((item.count / complaintStats.total) * 100) : 0;
                    return (
                      <Grid key={item.label} size={{ xs: 6, sm: 3 }}>
                        <Box
                          sx={{
                            p: 2,
                            height: '100%',
                            borderRadius: 2.5,
                            bgcolor: item.bg,
                            border: `1px solid ${item.border}`,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 0.75,
                          }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: item.color, flexShrink: 0 }} />
                            <Typography variant="caption" fontWeight={700} sx={{ color: UI.muted }} noWrap>
                              {item.label}
                            </Typography>
                          </Box>
                          <Typography variant="h4" fontWeight={800} sx={{ color: UI.ink, fontSize: { xs: '1.7rem', sm: '2rem' }, lineHeight: 1.1 }}>
                            {item.count}
                          </Typography>
                          <Typography variant="caption" sx={{ color: UI.muted, fontWeight: 500 }}>
                            {pct}% of cases
                          </Typography>
                        </Box>
                      </Grid>
                    );
                  })}
                </Grid>

                <Box sx={{ ...innerBoxSx, p: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="caption" fontWeight={700} sx={{ color: UI.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Case Status Breakdown
                    </Typography>
                    <Typography variant="caption" fontWeight={700} sx={{ color: UI.ink }}>
                      Total: {complaintStats.total}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      display: 'flex',
                      width: '100%',
                      height: 12,
                      borderRadius: 99,
                      overflow: 'hidden',
                      bgcolor: UI.track,
                    }}
                  >
                    {complaintStats.total > 0 &&
                      complaintSegments
                        .filter((s) => s.count > 0)
                        .map((seg) => (
                          <Tooltip key={seg.label} title={`${seg.label}: ${seg.count}`} arrow>
                            <Box
                              sx={{
                                width: `${(seg.count / complaintStats.total) * 100}%`,
                                bgcolor: seg.color,
                                transition: 'width 0.4s ease',
                              }}
                            />
                          </Tooltip>
                        ))}
                  </Box>
                </Box>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* 2. Residents Overview */}
        <Grid size={{ xs: 12, lg: 6 }}>
          <Paper elevation={0} sx={panelSx}>
            <SectionHeader
              title="Residents Overview"
              subtitle="Gender split, voter registration & age groups"
              actionLabel="View All"
              actionTo="/residents?status=active"
            />

            <Divider sx={{ mb: 2.5, borderColor: UI.softBorder }} />

            <Grid container spacing={2} sx={{ mb: 2.5 }}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Box sx={{ ...innerBoxSx, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Typography variant="caption" fontWeight={700} sx={{ color: UI.muted, textTransform: 'uppercase', letterSpacing: 0.5, mb: 1.5 }}>
                    Gender Split
                  </Typography>
                  <DonutChart segments={genderSegments} centerValue={residentStats.total} centerLabel="Active" />
                  <Stack direction="row" spacing={1.5} sx={{ mt: 2, flexWrap: 'wrap', justifyContent: 'center' }}>
                    {genderSegments.map((seg) => (
                      <Box key={seg.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: seg.color }} />
                        <Typography variant="caption" fontWeight={600} sx={{ color: UI.muted }}>
                          {seg.label}: <strong style={{ color: UI.ink }}>{seg.value}</strong>
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Box sx={{ ...innerBoxSx, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Typography variant="caption" fontWeight={700} sx={{ color: UI.muted, textTransform: 'uppercase', letterSpacing: 0.5, mb: 1.5 }}>
                    Voter Registration
                  </Typography>
                  <DonutChart segments={voterSegments} centerValue={`${residentStats.voterRate}%`} centerLabel="Voters" />
                  <Stack direction="row" spacing={1.5} sx={{ mt: 2, flexWrap: 'wrap', justifyContent: 'center' }}>
                    {voterSegments.map((seg) => (
                      <Box key={seg.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: seg.color }} />
                        <Typography variant="caption" fontWeight={600} sx={{ color: UI.muted }}>
                          {seg.label}: <strong style={{ color: UI.ink }}>{seg.value}</strong>
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </Grid>
            </Grid>

            <Box sx={{ ...innerBoxSx, mb: 2 }}>
              <Typography variant="caption" fontWeight={700} sx={{ color: UI.muted, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', mb: 1.75 }}>
                Resident Age Distribution
              </Typography>
              {residentStats.total === 0 ? (
                <Typography variant="body2" sx={{ color: UI.muted }}>
                  No resident records yet.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  {residentStats.ageGroups.map((group) => {
                    const pct = residentStats.total > 0 ? Math.round((group.count / residentStats.total) * 100) : 0;
                    return (
                      <StatBarRow
                        key={group.label}
                        label={group.label}
                        count={group.count}
                        pct={pct}
                        barWidthPct={pct}
                        barColor={UI.primary}
                        highlightCount
                      />
                    );
                  })}
                </Stack>
              )}
            </Box>

            <Box
              sx={{
                mt: 'auto',
                pt: 1.5,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1,
                borderTop: `1px solid ${UI.softBorder}`,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <PersonOff sx={{ fontSize: 18, color: UI.muted }} />
                <Typography variant="body2" sx={{ color: UI.muted }}>
                  Transferred / Inactive: <strong style={{ color: UI.ink }}>{residentStats.inactive}</strong>
                </Typography>
              </Box>
              <Button
                component={RouterLink}
                to="/residents?status=inactive"
                size="small"
                sx={{ textTransform: 'none', fontWeight: 600, color: UI.muted }}
              >
                View Inactive
              </Button>
            </Box>
          </Paper>
        </Grid>

        {/* 3. Households Overview (Distinct Teal/Emerald Theme) */}
        <Grid size={{ xs: 12, lg: 6 }}>
          <Paper
            elevation={0}
            sx={{
              ...panelSx,
              border: `1.5px solid ${householdTheme.border}`,
              background: householdTheme.panelBg,
            }}
          >
            <SectionHeader
              title="Households Overview"
              subtitle="Family size distribution & top streets"
              actionLabel="View All"
              actionTo="/households"
            />

            <Divider sx={{ mb: 2.5, borderColor: UI.softBorder }} />

            <Grid container spacing={2} sx={{ mb: 2.5 }}>
              <Grid size={{ xs: 6 }}>
                <Box sx={{ ...innerBoxSx, bgcolor: householdTheme.innerBg, borderColor: householdTheme.softBorder, p: 2, textAlign: 'center' }}>
                  <Typography variant="h4" fontWeight={800} sx={{ color: householdTheme.accent, lineHeight: 1.1 }}>
                    {householdStats.total}
                  </Typography>
                  <Typography variant="caption" fontWeight={600} sx={{ color: UI.muted }}>
                    Total Households
                  </Typography>
                </Box>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <Box sx={{ ...innerBoxSx, bgcolor: householdTheme.innerBg, borderColor: householdTheme.softBorder, p: 2, textAlign: 'center' }}>
                  <Typography variant="h4" fontWeight={800} sx={{ color: householdTheme.accent, lineHeight: 1.1 }}>
                    {householdStats.totalMembers}
                  </Typography>
                  <Typography variant="caption" fontWeight={600} sx={{ color: UI.muted }}>
                    Total Members
                  </Typography>
                </Box>
              </Grid>
            </Grid>

            <Box sx={{ ...innerBoxSx, bgcolor: householdTheme.innerBg, borderColor: householdTheme.softBorder, mb: 2.5 }}>
              <Typography variant="caption" fontWeight={700} sx={{ color: UI.muted, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', mb: 0.5 }}>
                Household Size Distribution
              </Typography>
              <ColumnChart
                data={householdStats.sizeBuckets}
                maxVal={householdStats.maxBucketCount}
                barColor={householdTheme.accent}
              />
            </Box>

            <Box sx={{ ...innerBoxSx, bgcolor: householdTheme.innerBg, borderColor: householdTheme.softBorder, mt: 'auto' }}>
              <Typography variant="caption" fontWeight={700} sx={{ color: UI.muted, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', mb: 1.75 }}>
                Top Streets by Household Count
              </Typography>
              {householdStats.topStreets.length === 0 ? (
                <Typography variant="body2" sx={{ color: UI.muted }}>
                  No household records yet.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  {householdStats.topStreets.map(([street, count]) => {
                    const sharePct = householdStats.total > 0 ? Math.round((count / householdStats.total) * 100) : 0;
                    const barPct = Math.round((count / householdStats.maxStreetCount) * 100);
                    return (
                      <StatBarRow
                        key={street}
                        label={street}
                        count={count}
                        pct={sharePct}
                        barWidthPct={barPct}
                        barColor={householdTheme.accent}
                        pillBg={householdTheme.accentTint}
                        pillColor={householdTheme.accent}
                      />
                    );
                  })}
                </Stack>
              )}
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
