/**
 * Icons.tsx - MUI Icon Adapter
 *
 * All icons are sourced from @mui/icons-material (Outlined variant for a clean,
 * professional monochrome look). Each component keeps the same exported name as
 * before so every consumer file works with zero changes.
 *
 * Props:
 *   size?       - pixel size (default 18). Passed as sx fontSize.
 *   color?      - CSS color string (default 'currentColor'). Passed as sx color.
 *   strokeWidth - ignored (MUI SVG icons are filled/outlined, not stroked).
 *   ...rest     - forwarded to the underlying MUI SvgIcon component.
 */

// MUI Outlined icons - clean, professional, monochrome
import DashboardOutlinedIcon        from '@mui/icons-material/DashboardOutlined';
import AccountBalanceOutlinedIcon   from '@mui/icons-material/AccountBalanceOutlined';
import SchoolOutlinedIcon           from '@mui/icons-material/SchoolOutlined';
import ApartmentOutlinedIcon        from '@mui/icons-material/ApartmentOutlined';
import MenuBookOutlinedIcon         from '@mui/icons-material/MenuBookOutlined';
import GroupsOutlinedIcon           from '@mui/icons-material/GroupsOutlined';
import MeetingRoomOutlinedIcon      from '@mui/icons-material/MeetingRoomOutlined';
import AutoStoriesOutlinedIcon      from '@mui/icons-material/AutoStoriesOutlined';
import PersonOutlinedIcon           from '@mui/icons-material/PersonOutlined';
import BadgeOutlinedIcon            from '@mui/icons-material/BadgeOutlined';
import CalendarMonthOutlinedIcon    from '@mui/icons-material/CalendarMonthOutlined';
import FactCheckOutlinedIcon        from '@mui/icons-material/FactCheckOutlined';
import ScienceOutlinedIcon          from '@mui/icons-material/ScienceOutlined';
import AssignmentOutlinedIcon       from '@mui/icons-material/AssignmentOutlined';
import FolderOutlinedIcon           from '@mui/icons-material/FolderOutlined';
import BarChartOutlinedIcon         from '@mui/icons-material/BarChartOutlined';
import ChatBubbleOutlineOutlinedIcon from '@mui/icons-material/ChatBubbleOutlineOutlined';
import GppBadOutlinedIcon           from '@mui/icons-material/GppBadOutlined';
import NotificationsOutlinedIcon    from '@mui/icons-material/NotificationsOutlined';
import MonitorOutlinedIcon          from '@mui/icons-material/MonitorOutlined';
import AttachMoneyOutlinedIcon      from '@mui/icons-material/AttachMoneyOutlined';
import SecurityOutlinedIcon         from '@mui/icons-material/SecurityOutlined';
import LanguageOutlinedIcon         from '@mui/icons-material/LanguageOutlined';
import DescriptionOutlinedIcon      from '@mui/icons-material/DescriptionOutlined';
import SettingsOutlinedIcon         from '@mui/icons-material/SettingsOutlined';
import SearchOutlinedIcon           from '@mui/icons-material/SearchOutlined';
import AddOutlinedIcon              from '@mui/icons-material/AddOutlined';
import EditOutlinedIcon             from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlinedIcon    from '@mui/icons-material/DeleteOutlineOutlined';
import CheckOutlinedIcon            from '@mui/icons-material/CheckOutlined';
import WbSunnyOutlinedIcon          from '@mui/icons-material/WbSunnyOutlined';
import DarkModeOutlinedIcon         from '@mui/icons-material/DarkModeOutlined';
import ChevronRightOutlinedIcon     from '@mui/icons-material/ChevronRightOutlined';
import LogoutOutlinedIcon           from '@mui/icons-material/LogoutOutlined';
import CampaignOutlinedIcon         from '@mui/icons-material/CampaignOutlined';
import type { SvgIconProps }        from '@mui/material/SvgIcon';

// Adapter prop interface (backward-compatible with old SVG-based icons)
export interface IconProps extends Omit<SvgIconProps, 'color'> {
  /** Pixel size - maps to MUI fontSize sx property. Default: 18 */
  size?: number;
  /** CSS color string. Default: 'currentColor' */
  color?: string;
  /** Ignored - MUI icons are outlined/filled, not stroked */
  strokeWidth?: number;
}

/** Converts the legacy {size, color} API into MUI sx props */
const toSx = (size: number, color: string, sx?: SvgIconProps['sx']) => ({
  fontSize: size,
  color,
  ...( typeof sx === 'object' && sx !== null ? sx : {} ),
});

// Ignore the legacy SVG-only prop without passing it to MUI or changing icon styling.
function muiProps(props: Omit<IconProps, 'size' | 'color' | 'sx'>) {
  const result = { ...props };
  delete result.strokeWidth;
  return result;
}

// Icon exports - identical names to old Icons.tsx so all consumers work unchanged

export const IconDashboard    = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <DashboardOutlinedIcon       sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconUniversity   = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <AccountBalanceOutlinedIcon  sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconFaculty      = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <SchoolOutlinedIcon          sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconDepartment   = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <ApartmentOutlinedIcon       sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconCourse       = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <MenuBookOutlinedIcon        sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconBatch        = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <GroupsOutlinedIcon          sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconClass        = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <MeetingRoomOutlinedIcon     sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconSubject      = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <AutoStoriesOutlinedIcon     sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconStudent      = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <PersonOutlinedIcon          sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconLecturer     = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <BadgeOutlinedIcon           sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconTimetable    = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <CalendarMonthOutlinedIcon   sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconAttendance   = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <FactCheckOutlinedIcon       sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconPractical    = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <ScienceOutlinedIcon         sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconAssignment   = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <AssignmentOutlinedIcon      sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconResource     = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <FolderOutlinedIcon          sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconGrade        = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <BarChartOutlinedIcon        sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconFeedback     = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <ChatBubbleOutlineOutlinedIcon sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconHarassment   = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <GppBadOutlinedIcon          sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconAnnouncement = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <CampaignOutlinedIcon        sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconNotification = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <NotificationsOutlinedIcon   sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconPlatform     = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <MonitorOutlinedIcon         sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconDollar       = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <AttachMoneyOutlinedIcon     sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconShield       = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <SecurityOutlinedIcon        sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconGlobe        = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <LanguageOutlinedIcon        sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconFileText     = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <DescriptionOutlinedIcon     sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconSettings     = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <SettingsOutlinedIcon        sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconSearch       = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <SearchOutlinedIcon          sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconPlus         = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <AddOutlinedIcon             sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconEdit         = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <EditOutlinedIcon            sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconTrash        = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <DeleteOutlineOutlinedIcon   sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconCheck        = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <CheckOutlinedIcon           sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconSun          = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <WbSunnyOutlinedIcon         sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconMoon         = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <DarkModeOutlinedIcon        sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconCalendar     = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <CalendarMonthOutlinedIcon   sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconBook         = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <AutoStoriesOutlinedIcon     sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconChevronRight = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <ChevronRightOutlinedIcon    sx={toSx(size, color, sx)} {...muiProps(p)} />;

export const IconLogOut       = ({ size = 18, color = 'currentColor', sx, ...p }: IconProps) =>
  <LogoutOutlinedIcon          sx={toSx(size, color, sx)} {...muiProps(p)} />;