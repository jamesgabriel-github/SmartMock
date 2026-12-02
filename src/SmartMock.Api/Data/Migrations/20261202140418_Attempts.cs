using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace SmartMock.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class Attempts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "attempts",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    bank_id = table.Column<long>(type: "bigint", nullable: true),
                    share_code = table.Column<string>(type: "text", nullable: true),
                    bank_name = table.Column<string>(type: "text", nullable: false),
                    hue = table.Column<short>(type: "smallint", nullable: false),
                    style = table.Column<string>(type: "text", nullable: false),
                    mode = table.Column<string>(type: "text", nullable: false),
                    delivery = table.Column<string>(type: "text", nullable: false),
                    question_count = table.Column<int>(type: "integer", nullable: false),
                    shuffle = table.Column<bool>(type: "boolean", nullable: false),
                    timer_minutes = table.Column<int>(type: "integer", nullable: true),
                    started_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    deadline_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    finished_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    timed_out = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    score = table.Column<decimal>(type: "numeric(6,2)", precision: 6, scale: 2, nullable: true),
                    percent = table.Column<int>(type: "integer", nullable: true),
                    best_run = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_attempts", x => x.id);
                    table.CheckConstraint("ck_attempts_delivery", "delivery in ('text', 'voice')");
                    table.CheckConstraint("ck_attempts_hue", "hue between 0 and 4");
                    table.CheckConstraint("ck_attempts_mode", "mode in ('practice', 'exam')");
                    table.CheckConstraint("ck_attempts_style", "style in ('multipleChoice', 'identification')");
                    table.ForeignKey(
                        name: "fk_attempts_banks_bank_id",
                        column: x => x.bank_id,
                        principalTable: "banks",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_attempts_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "attempt_answers",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    attempt_id = table.Column<long>(type: "bigint", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    question_id = table.Column<long>(type: "bigint", nullable: true),
                    run_as = table.Column<string>(type: "text", nullable: false),
                    prompt = table.Column<string>(type: "text", nullable: false),
                    answer = table.Column<string>(type: "text", nullable: false),
                    items = table.Column<List<string>>(type: "text[]", nullable: false, defaultValueSql: "'{}'"),
                    accepted_answers = table.Column<List<string>>(type: "text[]", nullable: false, defaultValueSql: "'{}'"),
                    explanation = table.Column<string>(type: "text", nullable: true),
                    source_excerpt = table.Column<string>(type: "text", nullable: true),
                    language = table.Column<string>(type: "text", nullable: true),
                    choices = table.Column<List<string>>(type: "text[]", nullable: false, defaultValueSql: "'{}'"),
                    response_text = table.Column<string>(type: "text", nullable: true),
                    response_choice = table.Column<short>(type: "smallint", nullable: true),
                    response_items = table.Column<List<string>>(type: "text[]", nullable: true),
                    checked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    score = table.Column<decimal>(type: "numeric(4,2)", precision: 4, scale: 2, nullable: true),
                    hit = table.Column<int>(type: "integer", nullable: true),
                    total = table.Column<int>(type: "integer", nullable: true),
                    matched_by = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_attempt_answers", x => x.id);
                    table.CheckConstraint("ck_attempt_answers_matched_by", "matched_by in ('exact', 'alternate', 'typo')");
                    table.CheckConstraint("ck_attempt_answers_run_as", "run_as in ('multipleChoice', 'identification', 'enumeration', 'trueFalse')");
                    table.ForeignKey(
                        name: "fk_attempt_answers_attempts_attempt_id",
                        column: x => x.attempt_id,
                        principalTable: "attempts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_attempt_answers_questions_question_id",
                        column: x => x.question_id,
                        principalTable: "questions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "ix_attempt_answers_attempt_id_position",
                table: "attempt_answers",
                columns: new[] { "attempt_id", "position" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_attempt_answers_question_id",
                table: "attempt_answers",
                column: "question_id");

            migrationBuilder.CreateIndex(
                name: "ix_attempts_bank_id",
                table: "attempts",
                column: "bank_id");

            migrationBuilder.CreateIndex(
                name: "ix_attempts_user_id_finished_at",
                table: "attempts",
                columns: new[] { "user_id", "finished_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "attempt_answers");

            migrationBuilder.DropTable(
                name: "attempts");
        }
    }
}
