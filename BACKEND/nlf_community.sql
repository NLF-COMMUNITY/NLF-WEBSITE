-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Jun 29, 2026 at 09:15 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.1.25

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `nlf_community`
--

-- --------------------------------------------------------

--
-- Table structure for table `admins`
--

CREATE TABLE `admins` (
  `id` int(11) NOT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `admins`
--

INSERT INTO `admins` (`id`, `name`, `email`, `password_hash`, `created_at`) VALUES
(2, 'Super Admin', 'admin@nlf.com', '$2b$12$0CP0TVDHdY7t7sxkHh61SuRRzdnGlp/aYyM.DsVH/VMqYVUsJ905G', '2026-06-16 11:06:42');

-- --------------------------------------------------------

--
-- Table structure for table `calendar_events`
--

CREATE TABLE `calendar_events` (
  `id` int(11) NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `event_type` varchar(50) NOT NULL,
  `event_date` date NOT NULL,
  `worship_leader` varchar(255) DEFAULT NULL,
  `preacher` varchar(255) DEFAULT NULL,
  `guest_preacher` varchar(255) DEFAULT NULL,
  `guest_testimony` varchar(255) DEFAULT NULL,
  `communion` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `children`
--

CREATE TABLE `children` (
  `id` int(11) NOT NULL,
  `member_id` int(11) NOT NULL,
  `name` varchar(255) NOT NULL,
  `dob` date NOT NULL,
  `gender` varchar(20) NOT NULL,
  `accepted_jesus` tinyint(1) DEFAULT 0,
  `salvation_year` int(11) DEFAULT NULL,
  `salvation_place` varchar(255) DEFAULT NULL,
  `testimony` text DEFAULT NULL,
  `baptized` tinyint(1) DEFAULT 0,
  `baptism_date` date DEFAULT NULL,
  `baptism_church` varchar(255) DEFAULT NULL,
  `baptism_pastor` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `communication_preferences`
--

CREATE TABLE `communication_preferences` (
  `id` int(11) NOT NULL,
  `member_id` int(11) NOT NULL,
  `receive_announcements` tinyint(1) DEFAULT 0,
  `contact_sms` tinyint(1) DEFAULT 0,
  `event_reminders` tinyint(1) DEFAULT 0,
  `preferred_channel` varchar(50) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `fellowship_rsvps`
--

CREATE TABLE `fellowship_rsvps` (
  `id` int(11) NOT NULL,
  `member_id` int(11) NOT NULL,
  `person` tinyint(1) DEFAULT 0,
  `spouse` tinyint(1) DEFAULT 0,
  `child_1` tinyint(1) DEFAULT 0,
  `child_2` tinyint(1) DEFAULT 0,
  `child_3` tinyint(1) DEFAULT 0,
  `guest_1` tinyint(1) DEFAULT 0,
  `guest_2` tinyint(1) DEFAULT 0,
  `guest_3` tinyint(1) DEFAULT 0,
  `guest_4` tinyint(1) DEFAULT 0,
  `guest_family_count` int(11) DEFAULT 0,
  `rsvp_date` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `members`
--

CREATE TABLE `members` (
  `id` int(11) NOT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `contact` varchar(20) NOT NULL,
  `whatsapp` varchar(20) DEFAULT NULL,
  `dob` date NOT NULL,
  `gender` varchar(20) NOT NULL,
  `occupation` varchar(255) DEFAULT NULL,
  `address` text NOT NULL,
  `is_married` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `members`
--

INSERT INTO `members` (`id`, `name`, `email`, `contact`, `whatsapp`, `dob`, `gender`, `occupation`, `address`, `is_married`, `created_at`) VALUES
(1, 'string', 'user@example.com', '0904673056', '6895581618', '2026-06-15', 'string', 'string', 'string', 0, '2026-06-15 13:43:07'),
(2, 'raj', 'rajkumarbetham01@gmail.com', '7028282828', NULL, '2026-06-09', 'Male', NULL, '5-21, AP', 0, '2026-06-15 14:02:14');

-- --------------------------------------------------------

--
-- Table structure for table `membership_commitments`
--

CREATE TABLE `membership_commitments` (
  `id` int(11) NOT NULL,
  `member_id` int(11) NOT NULL,
  `agree_guidelines` tinyint(1) DEFAULT 0,
  `reviewed_values` tinyint(1) DEFAULT 0,
  `code_conduct` tinyint(1) DEFAULT 0,
  `speak_leaders` tinyint(1) DEFAULT 0,
  `ready_active` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `ministry_interests`
--

CREATE TABLE `ministry_interests` (
  `id` int(11) NOT NULL,
  `member_id` int(11) NOT NULL,
  `gifts_talents` text DEFAULT NULL,
  `worship_team` tinyint(1) DEFAULT 0,
  `youth_ministry` tinyint(1) DEFAULT 0,
  `outreach_programs` tinyint(1) DEFAULT 0,
  `hospitality_service` tinyint(1) DEFAULT 0,
  `childrens_ministry` tinyint(1) DEFAULT 0,
  `preaching_teaching` tinyint(1) DEFAULT 0,
  `leadership_contact` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `spiritual_details`
--

CREATE TABLE `spiritual_details` (
  `id` int(11) NOT NULL,
  `member_id` int(11) NOT NULL,
  `accepted_jesus` tinyint(1) DEFAULT 0,
  `salvation_year` int(11) DEFAULT NULL,
  `salvation_place` varchar(255) DEFAULT NULL,
  `testimony` text DEFAULT NULL,
  `baptized` tinyint(1) DEFAULT 0,
  `baptism_date` date DEFAULT NULL,
  `baptism_church` varchar(255) DEFAULT NULL,
  `baptism_pastor` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `spiritual_details`
--

INSERT INTO `spiritual_details` (`id`, `member_id`, `accepted_jesus`, `salvation_year`, `salvation_place`, `testimony`, `baptized`, `baptism_date`, `baptism_church`, `baptism_pastor`) VALUES
(1, 1, 0, 0, 'string', 'string', 0, '2026-06-15', 'string', 'string'),
(2, 2, 0, NULL, NULL, NULL, 0, NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Table structure for table `spouses`
--

CREATE TABLE `spouses` (
  `id` int(11) NOT NULL,
  `member_id` int(11) NOT NULL,
  `name` varchar(255) NOT NULL,
  `dob` date NOT NULL,
  `anniversary` date NOT NULL,
  `profession` varchar(100) NOT NULL,
  `profession_other` varchar(255) DEFAULT NULL,
  `accepted_jesus` tinyint(1) DEFAULT 0,
  `salvation_year` int(11) DEFAULT NULL,
  `salvation_place` varchar(255) DEFAULT NULL,
  `testimony` text DEFAULT NULL,
  `baptized` tinyint(1) DEFAULT 0,
  `baptism_date` date DEFAULT NULL,
  `baptism_church` varchar(255) DEFAULT NULL,
  `baptism_pastor` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `admins`
--
ALTER TABLE `admins`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Indexes for table `calendar_events`
--
ALTER TABLE `calendar_events`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `children`
--
ALTER TABLE `children`
  ADD PRIMARY KEY (`id`),
  ADD KEY `member_id` (`member_id`);

--
-- Indexes for table `communication_preferences`
--
ALTER TABLE `communication_preferences`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `member_id` (`member_id`);

--
-- Indexes for table `fellowship_rsvps`
--
ALTER TABLE `fellowship_rsvps`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `member_id` (`member_id`);

--
-- Indexes for table `members`
--
ALTER TABLE `members`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Indexes for table `membership_commitments`
--
ALTER TABLE `membership_commitments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `member_id` (`member_id`);

--
-- Indexes for table `ministry_interests`
--
ALTER TABLE `ministry_interests`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `member_id` (`member_id`);

--
-- Indexes for table `spiritual_details`
--
ALTER TABLE `spiritual_details`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `member_id` (`member_id`);

--
-- Indexes for table `spouses`
--
ALTER TABLE `spouses`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `member_id` (`member_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `admins`
--
ALTER TABLE `admins`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `calendar_events`
--
ALTER TABLE `calendar_events`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `children`
--
ALTER TABLE `children`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `communication_preferences`
--
ALTER TABLE `communication_preferences`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `fellowship_rsvps`
--
ALTER TABLE `fellowship_rsvps`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `members`
--
ALTER TABLE `members`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `membership_commitments`
--
ALTER TABLE `membership_commitments`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `ministry_interests`
--
ALTER TABLE `ministry_interests`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `spiritual_details`
--
ALTER TABLE `spiritual_details`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `spouses`
--
ALTER TABLE `spouses`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `children`
--
ALTER TABLE `children`
  ADD CONSTRAINT `children_ibfk_1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `communication_preferences`
--
ALTER TABLE `communication_preferences`
  ADD CONSTRAINT `communication_preferences_ibfk_1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `fellowship_rsvps`
--
ALTER TABLE `fellowship_rsvps`
  ADD CONSTRAINT `fellowship_rsvps_ibfk_1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `membership_commitments`
--
ALTER TABLE `membership_commitments`
  ADD CONSTRAINT `membership_commitments_ibfk_1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `ministry_interests`
--
ALTER TABLE `ministry_interests`
  ADD CONSTRAINT `ministry_interests_ibfk_1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `spiritual_details`
--
ALTER TABLE `spiritual_details`
  ADD CONSTRAINT `spiritual_details_ibfk_1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `spouses`
--
ALTER TABLE `spouses`
  ADD CONSTRAINT `spouses_ibfk_1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
