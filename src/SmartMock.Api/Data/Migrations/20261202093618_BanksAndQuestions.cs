using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace SmartMock.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class BanksAndQuestions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "banks",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    hue = table.Column<short>(type: "smallint", nullable: false),
                    share_code = table.Column<string>(type: "text", nullable: true),
                    share_since = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    share_expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    copies_count = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    copied_from_bank_id = table.Column<long>(type: "bigint", nullable: true),
                    copied_from_owner_name = table.Column<string>(type: "text", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_banks", x => x.id);
                    table.CheckConstraint("ck_banks_hue", "hue between 0 and 4");
                    table.CheckConstraint("ck_banks_name", "char_length(name) between 1 and 100");
                    table.ForeignKey(
                        name: "fk_banks_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "questions",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    bank_id = table.Column<long>(type: "bigint", nullable: false),
                    format = table.Column<string>(type: "text", nullable: false),
                    prompt = table.Column<string>(type: "text", nullable: false),
                    answer = table.Column<string>(type: "text", nullable: false),
                    items = table.Column<List<string>>(type: "text[]", nullable: false, defaultValueSql: "'{}'"),
                    wrong_options = table.Column<List<string>>(type: "text[]", nullable: false, defaultValueSql: "'{}'"),
                    accepted_answers = table.Column<List<string>>(type: "text[]", nullable: false, defaultValueSql: "'{}'"),
                    explanation = table.Column<string>(type: "text", nullable: true),
                    check_explanation = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    status = table.Column<string>(type: "text", nullable: false),
                    origin = table.Column<string>(type: "text", nullable: false),
                    rule = table.Column<string>(type: "text", nullable: true),
                    score = table.Column<decimal>(type: "numeric(3,2)", precision: 3, scale: 2, nullable: true),
                    language = table.Column<string>(type: "text", nullable: true),
                    source_excerpt = table.Column<string>(type: "text", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_questions", x => x.id);
                    table.CheckConstraint("ck_questions_format", "format in ('objective', 'enumeration', 'trueFalse')");
                    table.CheckConstraint("ck_questions_language", "language in ('en', 'fil')");
                    table.CheckConstraint("ck_questions_origin", "origin in ('manual', 'basic')");
                    table.CheckConstraint("ck_questions_prompt", "char_length(prompt) between 1 and 1000");
                    table.CheckConstraint("ck_questions_status", "status in ('draft', 'ready')");
                    table.ForeignKey(
                        name: "fk_questions_banks_bank_id",
                        column: x => x.bank_id,
                        principalTable: "banks",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_banks_share_code",
                table: "banks",
                column: "share_code",
                unique: true,
                filter: "share_code is not null");

            migrationBuilder.CreateIndex(
                name: "ix_banks_user_id",
                table: "banks",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_questions_bank_id_status",
                table: "questions",
                columns: new[] { "bank_id", "status" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "questions");

            migrationBuilder.DropTable(
                name: "banks");
        }
    }
}
